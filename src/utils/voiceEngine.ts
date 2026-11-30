import { VoiceLang } from './voiceTranslations';

export type { VoiceLang } from './voiceTranslations';

export type VoiceEngineMode = 'groq-api' | 'open-whisper' | 'android-native' | 'web-speech' | 'text-fallback';
export type SelectableMicEngine = 'groq-api' | 'open-whisper' | 'web-speech';

export interface VoiceServerCapabilities {
  checked: boolean;
  publicMode: boolean;
  requiresSecretKeys: boolean;
  cloudApiAvailable?: boolean;
  cloudProvider?: 'groq' | 'openai' | null;
  cloudModel?: string | null;
  whisperModel?: string;
}

export interface VoiceListenCallbacks {
  lang?: VoiceLang;
  preferredEngine?: SelectableMicEngine;
  pushToTalk?: boolean;
  onInterim?: (text: string) => void;
  onResult: (transcript: string, meta?: { engine?: VoiceEngineMode; model?: string }) => void;
  onEngineChange?: (mode: VoiceEngineMode, fallbackEngine?: SelectableMicEngine) => void;
  onTranscribing?: () => void;
  onModelProgress?: (percent: number, detail: string) => void;
  onAudioLevel?: (level: number) => void;
  onError?: (message: string, code?: string) => void;
  onEnd?: () => void;
}

export interface SpeakVoiceOptions {
  clipKey?: string;
  preferDynamicTts?: boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface NativeAndroidBridge {
  printPage?: () => void;
  startVoiceRecognition?: (langTag: string) => void;
  stopVoiceRecognition?: () => void;
  speak?: (text: string, langTag: string) => void;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
    RivaatAndroid?: NativeAndroidBridge;
    __onRivaatVoiceNativeResult?: (transcript: string, isFinal: boolean) => void;
    __onRivaatVoiceNativeError?: (message: string) => void;
  }
}

const MAX_RECORDING_MS = 15_000;
const SILENCE_HOLD_MS = 1_100;
const SPEECH_RMS_THRESHOLD = 0.014;
const OPEN_WHISPER_MODEL = 'onnx-community/whisper-base';

let activeRecognition: SpeechRecognitionLike | null = null;
let activeCallbacks: VoiceListenCallbacks | null = null;
let activeAudioPlayer: HTMLAudioElement | null = null;
let activeRecorderCleanup: ((submitRecording: boolean) => void) | null = null;
let pendingPttRelease = false;
let ttsPlaybackNonce = 0;

let whisperWorker: Worker | null = null;
let whisperRequestId = 0;
let whisperModelReady = false;
const pendingWhisperRequests = new Map<
  number,
  { resolve: (res: { transcript: string; model: string }) => void; reject: (err: Error) => void }
>();
let activeProgressListener: ((pct: number, detail: string) => void) | null = null;

let cachedCapabilities: VoiceServerCapabilities = {
  checked: false,
  publicMode: true,
  requiresSecretKeys: false,
  cloudApiAvailable: false,
  cloudProvider: null,
  cloudModel: null,
  whisperModel: OPEN_WHISPER_MODEL,
};
let pendingCapFetch: Promise<VoiceServerCapabilities> | null = null;

export function hasCloudApiConfigured(): boolean {
  return Boolean(cachedCapabilities.cloudApiAvailable);
}

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function canCaptureMicAudio(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return Boolean(typeof navigator.mediaDevices?.getUserMedia === 'function' && typeof MediaRecorder !== 'undefined');
}

function canRunOpenWhisper(): boolean {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return false;
  return canCaptureMicAudio();
}

export function isWebSpeechSupported(): boolean {
  return Boolean(getSpeechCtor());
}

export function isOpenWhisperSupported(): boolean {
  return canRunOpenWhisper();
}

export function isCloudVoiceSupported(): boolean {
  return canCaptureMicAudio();
}

export async function fetchVoiceCapabilities(force = false): Promise<VoiceServerCapabilities> {
  if (typeof window === 'undefined') return cachedCapabilities;
  if (cachedCapabilities.checked && !force) return cachedCapabilities;
  if (pendingCapFetch && !force) return pendingCapFetch;

  pendingCapFetch = fetch('./api/voice/capabilities', {
    method: 'GET',
    cache: 'no-store',
  })
    .then(async (res) => {
      if (!res.ok) throw new Error('Capabilities unavailable');
      const data = await res.json();
      cachedCapabilities = {
        checked: true,
        publicMode: data?.publicMode !== false,
        requiresSecretKeys: Boolean(data?.requiresSecretKeys),
        cloudApiAvailable: Boolean(data?.cloudApiAvailable),
        cloudProvider:
          data?.cloudProvider === 'groq' || data?.cloudProvider === 'openai' ? data.cloudProvider : null,
        cloudModel: typeof data?.cloudModel === 'string' ? data.cloudModel : null,
        whisperModel: typeof data?.whisperModel === 'string' ? data.whisperModel : OPEN_WHISPER_MODEL,
      };
      return cachedCapabilities;
    })
    .catch(() => {
      cachedCapabilities = {
        checked: true,
        publicMode: true,
        requiresSecretKeys: false,
        cloudApiAvailable: false,
        cloudProvider: null,
        cloudModel: null,
        whisperModel: OPEN_WHISPER_MODEL,
      };
      return cachedCapabilities;
    })
    .finally(() => {
      pendingCapFetch = null;
    });

  return pendingCapFetch;
}

export function getVoiceCapabilities(preferredEngine?: SelectableMicEngine): {
  supported: boolean;
  mode: VoiceEngineMode;
  publicMode: boolean;
} {
  if (typeof window !== 'undefined' && window.RivaatAndroid?.startVoiceRecognition) {
    return { supported: true, mode: 'android-native', publicMode: true };
  }
  const cloudReady = hasCloudApiConfigured() && canCaptureMicAudio();
  if ((preferredEngine === 'groq-api' || !preferredEngine) && cloudReady) {
    return { supported: true, mode: 'groq-api', publicMode: true };
  }
  if (preferredEngine === 'open-whisper' && canRunOpenWhisper()) {
    return { supported: true, mode: 'open-whisper', publicMode: true };
  }
  if ((preferredEngine === 'web-speech' || !preferredEngine) && getSpeechCtor()) {
    return { supported: true, mode: 'web-speech', publicMode: true };
  }
  if (canRunOpenWhisper()) {
    return { supported: true, mode: 'open-whisper', publicMode: true };
  }
  if (getSpeechCtor()) {
    return { supported: true, mode: 'web-speech', publicMode: true };
  }
  return { supported: false, mode: 'text-fallback', publicMode: true };
}

export function registerNativeVoiceBridgeHandlers(): void {
  if (typeof window === 'undefined') return;

  window.__onRivaatVoiceNativeResult = (transcript: string, isFinal: boolean) => {
    const clean = (transcript || '').trim();
    if (!clean || !activeCallbacks) return;
    if (isFinal) {
      const cb = activeCallbacks;
      activeCallbacks = null;
      cb.onResult(clean, { engine: 'android-native' });
      cb.onEnd?.();
    } else {
      activeCallbacks.onInterim?.(clean);
    }
  };

  window.__onRivaatVoiceNativeError = (message: string) => {
    const cb = activeCallbacks;
    activeCallbacks = null;
    if (cb) {
      cb.onError?.(message || 'Could not capture voice. Please try again.');
      cb.onEnd?.();
    }
  };
}

function getOrCreateWhisperWorker(): Worker {
  if (whisperWorker) return whisperWorker;

  whisperWorker = new Worker(new URL('../workers/whisperWorker.ts', import.meta.url), {
    type: 'module',
  });

  whisperWorker.addEventListener('message', (event: MessageEvent) => {
    const msg = event.data as
      | { type: 'progress'; progress: number; detail: string }
      | { type: 'ready'; model: string }
      | { type: 'result'; id: number; transcript: string; model: string }
      | { type: 'error'; id: number; message: string };

    if (msg.type === 'progress') {
      if (msg.progress >= 100) whisperModelReady = true;
      activeProgressListener?.(msg.progress, msg.detail);
      return;
    }

    if (msg.type === 'ready') {
      whisperModelReady = true;
      activeProgressListener?.(100, 'Open-Source Whisper ready.');
      return;
    }

    if (msg.type === 'result') {
      whisperModelReady = true;
      const pending = pendingWhisperRequests.get(msg.id);
      if (pending) {
        pendingWhisperRequests.delete(msg.id);
        pending.resolve({ transcript: msg.transcript, model: msg.model });
      }
      return;
    }

    if (msg.type === 'error') {
      const pending = pendingWhisperRequests.get(msg.id);
      if (pending) {
        pendingWhisperRequests.delete(msg.id);
        pending.reject(new Error(msg.message || 'Whisper worker error.'));
      }
    }
  });

  whisperWorker.addEventListener('error', (err) => {
    const message = err.message || 'Failed to load in-browser Whisper worker.';
    for (const [id, pending] of pendingWhisperRequests.entries()) {
      pendingWhisperRequests.delete(id);
      pending.reject(new Error(message));
    }
  });

  return whisperWorker;
}

function cleanTranscriptStutter(raw: string): string {
  const compact = (raw || '').replace(/\s+/g, ' ').trim();
  const repeated = compact.match(/^(.{2,80}?)(?:[\s,;।]+)\1$/i);
  return repeated?.[1] ? repeated[1].trim() : compact;
}

function prepareWhisperAudio16k(pcm: Float32Array, sampleRate = 16000): Float32Array {
  if (pcm.length === 0) return new Float32Array(0);

  // 1. Remove hardware DC offset
  let mean = 0;
  for (let i = 0; i < pcm.length; i += 1) mean += pcm[i];
  mean /= pcm.length;

  const centered = new Float32Array(pcm.length);
  let maxAbs = 0;
  let sumSq = 0;
  for (let i = 0; i < pcm.length; i += 1) {
    const val = pcm[i] - mean;
    centered[i] = val;
    const abs = Math.abs(val);
    if (abs > maxAbs) maxAbs = abs;
    sumSq += val * val;
  }
  const rms = Math.sqrt(sumSq / pcm.length);

  // Reject dead-muted mic silence while keeping quiet laptop/phone speech
  if (maxAbs < 0.0025 || rms < 0.00035) {
    return new Float32Array(0);
  }

  // 2. Locate active speech via 20ms RMS frames (ignores 1ms click spikes, keeps soft "hi" onset)
  const frameSize = Math.max(160, Math.round(sampleRate * 0.02));
  const frameCount = Math.max(1, Math.floor(centered.length / frameSize));
  const frameRms = new Float32Array(frameCount);
  let maxFrameRms = 0;
  for (let f = 0; f < frameCount; f += 1) {
    const offset = f * frameSize;
    let fSq = 0;
    for (let j = 0; j < frameSize; j += 1) {
      const s = centered[offset + j];
      fSq += s * s;
    }
    const r = Math.sqrt(fSq / frameSize);
    frameRms[f] = r;
    if (r > maxFrameRms) maxFrameRms = r;
  }

  const activeThreshold = Math.max(0.0035, maxFrameRms * 0.14);
  let firstFrame = -1;
  let lastFrame = -1;
  for (let f = 0; f < frameCount; f += 1) {
    if (frameRms[f] >= activeThreshold) {
      if (firstFrame === -1) firstFrame = f;
      lastFrame = f;
    }
  }

  const padSamples = Math.round(sampleRate * 0.24);
  const start = firstFrame === -1 ? 0 : Math.max(0, firstFrame * frameSize - padSamples);
  const end = lastFrame === -1 ? centered.length : Math.min(centered.length, (lastFrame + 1) * frameSize + padSamples);
  const trimmed = centered.slice(start, end);
  if (trimmed.length < Math.round(sampleRate * 0.12)) {
    return new Float32Array(0);
  }

  // 3. Peak-normalize quiet laptop/phone speech to Whisper's sweet spot + smooth 12ms edge fades
  let trimPeak = 0;
  for (let i = 0; i < trimmed.length; i += 1) {
    const a = Math.abs(trimmed[i]);
    if (a > trimPeak) trimPeak = a;
  }
  const gain = trimPeak > 0.0015 && trimPeak < 0.7 ? Math.min(32, 0.78 / trimPeak) : 1;
  const fadeSamples = Math.min(Math.round(sampleRate * 0.012), Math.floor(trimmed.length / 6));

  for (let i = 0; i < trimmed.length; i += 1) {
    let sample = trimmed[i] * gain;
    if (fadeSamples > 0) {
      if (i < fadeSamples) {
        sample *= i / fadeSamples;
      } else if (i >= trimmed.length - fadeSamples) {
        sample *= (trimmed.length - 1 - i) / fadeSamples;
      }
    }
    trimmed[i] = Math.max(-1, Math.min(1, sample));
  }

  return trimmed;
}

async function decodeAudioBlobTo16kFloat32(blob: Blob): Promise<Float32Array> {
  const arrayBuf = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuf.slice(0));
    const targetLen = Math.max(1, Math.ceil(decoded.duration * 16000));
    const offline = new OfflineAudioContext(1, targetLen, 16000);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    return prepareWhisperAudio16k(rendered.getChannelData(0).slice(), 16000);
  } finally {
    audioCtx.close().catch(() => {});
  }
}

function encodePcm16Wav(pcm: Float32Array, sampleRate = 16000): Blob {
  const dataLen = pcm.length * 2;
  const buf = new ArrayBuffer(44 + dataLen);
  const view = new DataView(buf);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLen, true);
  writeStr(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLen, true);
  for (let i = 0; i < pcm.length; i += 1) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

function transcribeWithOpenWhisperWorker(
  audio16k: Float32Array,
  lang: VoiceLang,
  onProgress?: (pct: number, detail: string) => void
): Promise<{ transcript: string; model: string }> {
  const worker = getOrCreateWhisperWorker();
  activeProgressListener = onProgress || null;
  const id = ++whisperRequestId;

  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      if (pendingWhisperRequests.has(id)) {
        pendingWhisperRequests.delete(id);
        reject(new Error('Open-Source Whisper timed out while downloading or transcribing.'));
      }
    }, whisperModelReady ? 35_000 : 120_000);

    pendingWhisperRequests.set(id, {
      resolve: (res) => {
        window.clearTimeout(timer);
        resolve(res);
      },
      reject: (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    });

    worker.postMessage({ type: 'transcribe', id, audio: audio16k, lang }, [audio16k.buffer]);
  });
}

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return 'audio/webm';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c)) || '';
}

const CLOUD_ISO_LANG: Record<VoiceLang, string | null> = {
  'en-IN': 'en',
  hinglish: null,
  'hi-IN': 'hi',
  'bn-IN': 'bn',
  'te-IN': 'te',
  'ta-IN': 'ta',
  'mr-IN': 'mr',
  'gu-IN': 'gu',
  'kn-IN': 'kn',
  'ml-IN': 'ml',
};

async function transcribeWithCloudApi(
  blob: Blob,
  lang: VoiceLang
): Promise<{ transcript: string; engine: VoiceEngineMode; model: string }> {
  let res: Response | null = null;
  try {
    res = await fetch(`./api/voice/transcribe?lang=${encodeURIComponent(lang)}`, {
      method: 'POST',
      headers: {
        'Content-Type': blob.type || 'audio/webm',
      },
      body: blob,
    });
  } catch {
    res = null;
  }

  if (!res) {
    throw new Error('Could not reach voice transcription server.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Voice API error (HTTP ${res.status}).`);
  }

  return {
    transcript: String(data?.transcript || ''),
    engine: data?.engine === 'groq-api' || data?.engine === 'open-whisper' ? data.engine : 'groq-api',
    model: typeof data?.model === 'string' ? data.model : 'whisper-large-v3-turbo',
  };
}

function beginWebSpeechFallback(
  callbacks: VoiceListenCallbacks,
  lang: VoiceLang,
  allowWhisperFallback = true
): void {
  const speechLocale = lang === 'hinglish' ? 'en-IN' : lang;
  const Ctor = getSpeechCtor();
  if (!Ctor) {
    activeCallbacks = null;
    callbacks.onError?.(
      'Live mic is unavailable in this browser. Type a command or tap any quick button below — human voice replies are active!',
      'unsupported'
    );
    callbacks.onEnd?.();
    return;
  }

  const recognition = new Ctor();
  activeRecognition = recognition;
  recognition.lang = speechLocale;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  let finished = false;
  let latestInterim = '';

  recognition.onresult = (event) => {
    let interimText = '';
    let finalText = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const res = event.results[i];
      const text = res[0]?.transcript || '';
      if (res.isFinal) {
        finalText += text;
      } else {
        interimText += text;
      }
    }

    if (interimText.trim()) {
      const cleanedInterim = cleanTranscriptStutter(interimText);
      if (cleanedInterim) {
        latestInterim = cleanedInterim;
        callbacks.onInterim?.(cleanedInterim);
      }
    }

    if (finalText.trim() && !finished) {
      finished = true;
      latestInterim = '';
      activeRecognition = null;
      activeCallbacks = null;
      callbacks.onResult(cleanTranscriptStutter(finalText), { engine: 'web-speech' });
      callbacks.onEnd?.();
    }
  };

  recognition.onerror = (event) => {
    if (finished) return;
    finished = true;
    latestInterim = '';
    activeRecognition = null;

    if ((event.error === 'network' || event.error === 'service-not-allowed') && allowWhisperFallback) {
      if (hasCloudApiConfigured() && canCaptureMicAudio()) {
        activeCallbacks = callbacks;
        callbacks.onEngineChange?.('groq-api', 'groq-api');
        callbacks.onInterim?.('Switching voice capture mode…');
        void beginAudioRecorderCapture(callbacks, lang, 'groq-api');
        return;
      }
      if (canRunOpenWhisper()) {
        activeCallbacks = callbacks;
        callbacks.onEngineChange?.('open-whisper', 'open-whisper');
        callbacks.onInterim?.('Switching voice capture mode…');
        void beginAudioRecorderCapture(callbacks, lang, 'open-whisper');
        return;
      }
    }

    activeCallbacks = null;
    const errorMap: Record<string, string> = {
      'not-allowed': 'Microphone permission denied. Please allow mic access or type/tap a command below.',
      'no-speech': 'No speech detected. Hold Push-to-Talk and speak clearly, or tap a button below.',
      'audio-capture': 'No microphone found on this device. You can still type or tap commands below.',
      network: 'Voice service is offline right now — please type a command below!',
      aborted: '',
    };
    const msg = errorMap[event.error] ?? `Voice input stopped (${event.error}).`;
    if (msg) callbacks.onError?.(msg, event.error);
    callbacks.onEnd?.();
  };

  recognition.onend = () => {
    if (!finished) {
      finished = true;
      activeRecognition = null;
      activeCallbacks = null;
      if (latestInterim) {
        callbacks.onResult(latestInterim, { engine: 'web-speech' });
      }
      callbacks.onEnd?.();
    }
  };

  try {
    recognition.start();
  } catch (err) {
    activeRecognition = null;
    activeCallbacks = null;
    callbacks.onError?.(
      err instanceof Error ? err.message : 'Unable to start voice recognition.',
      'start-failed'
    );
    callbacks.onEnd?.();
  }
}

async function beginAudioRecorderCapture(
  callbacks: VoiceListenCallbacks,
  lang: VoiceLang,
  captureMode: 'groq-api' | 'open-whisper'
): Promise<void> {
  let stream: MediaStream;
  try {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }
  } catch (err) {
    const domErr = err as { name?: string };
    if (domErr?.name === 'NotAllowedError' || domErr?.name === 'PermissionDeniedError') {
      callbacks.onError?.(
        'Microphone permission denied. Please allow mic access or type/tap a command below.',
        'not-allowed'
      );
      callbacks.onEnd?.();
      return;
    }
    beginWebSpeechFallback(callbacks, lang, false);
    return;
  }

  if (activeCallbacks !== callbacks) {
    stream.getTracks().forEach((t) => t.stop());
    return;
  }

  // Pre-warm open-source ONNX Whisper model only when running in-browser Open Whisper
  if (captureMode === 'open-whisper') {
    try {
      activeProgressListener = callbacks.onModelProgress || null;
      getOrCreateWhisperWorker().postMessage({ type: 'warmup' });
    } catch {
      // Worker unavailable; decode/error path handles gracefully below
    }
  }

  const mimeType = pickRecorderMimeType();
  let recorder: MediaRecorder;
  try {
    recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    beginWebSpeechFallback(callbacks, lang, false);
    return;
  }

  const chunks: BlobPart[] = [];
  let shouldTranscribe = true;
  let cleanedUp = false;
  let maxTimer: number | null = null;
  let silenceRaf: number | null = null;
  let audioCtx: AudioContext | null = null;

  const stopHardware = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (maxTimer !== null) {
      window.clearTimeout(maxTimer);
      maxTimer = null;
    }
    if (silenceRaf !== null) {
      window.cancelAnimationFrame(silenceRaf);
      silenceRaf = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    stream.getTracks().forEach((t) => t.stop());
    if (activeRecorderCleanup === finishOrAbort) {
      activeRecorderCleanup = null;
    }
  };

  const finishOrAbort = (submit: boolean) => {
    shouldTranscribe = submit;
    if (!submit && activeCallbacks === callbacks) {
      activeCallbacks = null;
    }
    if (submit && recorder.state === 'recording') {
      try {
        recorder.requestData();
      } catch {
        // Ignore requestData unsupported/inactive edge errors
      }
    }
    if (recorder.state !== 'inactive') {
      try {
        recorder.stop();
        if (!submit) {
          stopHardware();
        }
        return;
      } catch {
        // ignore stop errors and fall through to hardware cleanup
      }
    }
    stopHardware();
  };

  activeRecorderCleanup = finishOrAbort;
  if (pendingPttRelease && callbacks.pushToTalk) {
    pendingPttRelease = false;
    stopHardware();
    if (activeCallbacks === callbacks) {
      activeCallbacks = null;
    }
    callbacks.onError?.('Hold the Push-to-Talk button while speaking, then release to send.', 'no-speech');
    callbacks.onEnd?.();
    return;
  }

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  recorder.onstop = async () => {
    stopHardware();
    const cb = activeCallbacks;
    if (!shouldTranscribe || cb !== callbacks) {
      return;
    }
    activeCallbacks = null;

    const blobType = recorder.mimeType || mimeType || 'audio/webm';
    const audioBlob = new Blob(chunks, { type: blobType });
    if (audioBlob.size < 200) {
      cb.onError?.(
        callbacks.pushToTalk
          ? 'Hold the Push-to-Talk button while speaking, then release.'
          : 'No speech captured. Tap the mic, speak clearly, then tap Done.',
        'no-speech'
      );
      cb.onEnd?.();
      return;
    }

    cb.onTranscribing?.();
    try {
      let decodedPcm16k: Float32Array | null = null;
      try {
        decodedPcm16k = await decodeAudioBlobTo16kFloat32(audioBlob);
      } catch {
        decodedPcm16k = null;
      }

      if (decodedPcm16k !== null && decodedPcm16k.length < 1600) {
        cb.onError?.(
          callbacks.pushToTalk
            ? 'No speech detected. Hold Push-to-Talk while speaking clearly.'
            : 'No speech detected. Hold Push-to-Talk and speak clearly closer to the mic.',
          'no-speech'
        );
        return;
      }

      if (captureMode === 'groq-api') {
        const uploadBlob = decodedPcm16k ? encodePcm16Wav(decodedPcm16k, 16000) : audioBlob;
        const result = await transcribeWithCloudApi(uploadBlob, lang);
        const transcript = cleanTranscriptStutter(result.transcript);
        if (!transcript) {
          cb.onError?.('No speech detected. Hold Push-to-Talk and speak clearly closer to the mic.', 'no-speech');
        } else {
          cb.onResult(transcript, {
            engine: result.engine,
            model: result.model,
          });
        }
        return;
      }

      const pcm16k = decodedPcm16k || (await decodeAudioBlobTo16kFloat32(audioBlob));
      if (pcm16k.length < 1600) {
        cb.onError?.('No speech detected. Hold Push-to-Talk and speak clearly closer to the mic.', 'no-speech');
        return;
      }
      const result = await transcribeWithOpenWhisperWorker(pcm16k, lang, cb.onModelProgress);
      const transcript = cleanTranscriptStutter(result.transcript);
      if (!transcript) {
        cb.onError?.('No speech detected. Hold Push-to-Talk and speak clearly.', 'no-speech');
      } else {
        cb.onResult(transcript, {
          engine: 'open-whisper',
          model: result.model,
        });
      }
    } catch (err) {
      cb.onError?.(
        err instanceof Error
          ? err.message
          : captureMode === 'groq-api'
          ? 'Groq Speech API could not process audio.'
          : 'Open-Source Whisper could not process audio.',
        captureMode === 'groq-api' ? 'groq-error' : 'whisper-error'
      );
    } finally {
      cb.onEnd?.();
    }
  };

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => {});
      }
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);
      let heardVoice = false;
      let lastVoiceAt = performance.now();

      const tick = () => {
        if (cleanedUp || recorder.state !== 'recording') return;
        analyser.getByteTimeDomainData(buf);
        let sumSq = 0;
        for (let i = 0; i < buf.length; i += 1) {
          const norm = (buf[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / buf.length);
        callbacks.onAudioLevel?.(Math.min(1, rms * 6));
        const now = performance.now();
        if (rms >= SPEECH_RMS_THRESHOLD) {
          heardVoice = true;
          lastVoiceAt = now;
        } else if (!callbacks.pushToTalk && heardVoice && now - lastVoiceAt > SILENCE_HOLD_MS) {
          finishOrAbort(true);
          return;
        }
        silenceRaf = window.requestAnimationFrame(tick);
      };
      silenceRaf = window.requestAnimationFrame(tick);
    }
  } catch {
    // Non-fatal: manual Done button & MAX_RECORDING_MS still complete recording
  }

  maxTimer = window.setTimeout(() => {
    finishOrAbort(true);
  }, MAX_RECORDING_MS);

  recorder.start(250);
}

export function startVoiceListening(callbacks: VoiceListenCallbacks): () => void {
  stopVoiceListening();
  stopSpeakingFeedback();
  pendingPttRelease = false;
  registerNativeVoiceBridgeHandlers();
  activeCallbacks = callbacks;

  const lang = callbacks.lang || 'en-IN';
  const speechLocale = lang === 'hinglish' ? 'en-IN' : lang;

  const dispatch = async () => {
    await fetchVoiceCapabilities();
    if (activeCallbacks !== callbacks) return;

    // 1. Native Android SpeechRecognizer inside Capacitor APK
    if (typeof window !== 'undefined' && window.RivaatAndroid?.startVoiceRecognition) {
      try {
        callbacks.onEngineChange?.('android-native');
        window.RivaatAndroid.startVoiceRecognition(speechLocale);
        return;
      } catch {
        // Fallback below
      }
    }

    // 2. Groq Whisper API (when GROQ_API_KEY is configured in server .env)
    if (
      (callbacks.preferredEngine === 'groq-api' || (!callbacks.preferredEngine && hasCloudApiConfigured())) &&
      hasCloudApiConfigured() &&
      canCaptureMicAudio()
    ) {
      callbacks.onEngineChange?.('groq-api');
      await beginAudioRecorderCapture(callbacks, lang, 'groq-api');
      return;
    }

    // 3. Keyless Browser Instant Mic (W3C Web Speech API, auto-falls back to Groq API / Open Whisper if offline)
    if ((callbacks.preferredEngine === 'web-speech' || !callbacks.preferredEngine) && getSpeechCtor()) {
      callbacks.onEngineChange?.('web-speech');
      beginWebSpeechFallback(callbacks, lang, true);
      return;
    }

    // 4. Keyless In-Browser Open-Source Whisper (ONNX WebGPU/WASM Worker, zero API keys)
    if (canRunOpenWhisper()) {
      callbacks.onEngineChange?.('open-whisper');
      await beginAudioRecorderCapture(callbacks, lang, 'open-whisper');
      return;
    }

    // 5. Browser Web Speech API / graceful typed fallback
    beginWebSpeechFallback(callbacks, lang, false);
  };

  void dispatch();
  return () => stopVoiceListening();
}

export function finishVoiceCapture(): void {
  if (activeRecorderCleanup) {
    activeRecorderCleanup(true);
    return;
  }
  if (activeCallbacks?.pushToTalk) {
    pendingPttRelease = true;
  }
  if (activeRecognition) {
    try {
      activeRecognition.stop();
    } catch {
      // ignore
    }
  }
}

export function stopVoiceListening(): void {
  pendingPttRelease = false;
  activeCallbacks = null;

  if (activeRecorderCleanup) {
    activeRecorderCleanup(false);
    activeRecorderCleanup = null;
  }

  if (typeof window !== 'undefined' && window.RivaatAndroid?.stopVoiceRecognition) {
    try {
      window.RivaatAndroid.stopVoiceRecognition();
    } catch {
      // ignore
    }
  }

  if (activeRecognition) {
    try {
      activeRecognition.abort();
    } catch {
      // ignore
    }
    activeRecognition = null;
  }
}

export function stopSpeakingFeedback(): void {
  ttsPlaybackNonce += 1;
  if (activeAudioPlayer) {
    try {
      activeAudioPlayer.pause();
      activeAudioPlayer.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioPlayer = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function pickBestNaturalVoice(lang: VoiceLang): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return null;

  const preferredKeywords = [
    'tanishaa',
    'shruti',
    'swara',
    'pallavi',
    'aarohi',
    'dhwani',
    'sapna',
    'sobhana',
    'neerja',
    'tara',
    'aman',
    'lekha',
    'rishi',
    'natural',
    'neural',
    'google',
    'enhanced',
    'premium',
  ];

  const langPrefix = lang === 'hinglish' ? 'en' : lang.split('-')[0].toLowerCase();
  const isStrictRegional = lang !== 'en-IN' && lang !== 'hinglish';
  const candidateVoices = isStrictRegional
    ? voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix))
    : voices;

  if (candidateVoices.length === 0) return null;

  const scored = candidateVoices.map((v) => {
    const vLang = v.lang.toLowerCase();
    const nameLower = `${v.name} ${vLang}`.toLowerCase();
    let score = 0;
    if (vLang === (lang === 'hinglish' ? 'en-in' : lang.toLowerCase())) score += 70;
    else if (vLang.startsWith(langPrefix)) score += 45;
    preferredKeywords.forEach((kw, idx) => {
      if (nameLower.includes(kw)) score += 50 - idx;
    });
    if (!v.localService) score += 8;
    return { voice: v, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.score > 0 ? scored[0].voice : isStrictRegional ? candidateVoices[0] : voices[0];
}

function speakWithBrowserOrAndroidFallback(text: string, lang: VoiceLang): boolean {
  if (!text.trim() || typeof window === 'undefined') return false;
  const ttsLang: VoiceLang = lang === 'hinglish' ? 'en-IN' : lang;

  if (window.RivaatAndroid?.speak) {
    try {
      window.RivaatAndroid.speak(text, ttsLang);
      return true;
    } catch {
      // fallback below
    }
  }

  if ('speechSynthesis' in window) {
    try {
      const selectedVoice = pickBestNaturalVoice(ttsLang);
      // Do not butcher Hindi/Bengali/Tamil text with an unrelated US-English OS voice when no regional voice is installed
      if (lang !== 'en-IN' && lang !== 'hinglish' && !selectedVoice) {
        return false;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
      utterance.lang = ttsLang;
      utterance.rate = 0.99;
      utterance.pitch = 1.02;
      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

const REGIONAL_STATIC_CLIPS = new Set([
  'area_updated',
  'bag_added',
  'cat_dresses',
  'cat_kurtas',
  'cat_sarees',
  'cat_shirts',
  'cat_suits',
  'close_overlay',
  'delivery_cash',
  'delivery_next',
  'delivery_receipt_show',
  'delivery_step3',
  'delivery_upi',
  'dukaans_tab',
  'explore_tab',
  'inspect_garment',
  'mic_blocked',
  'open_bag',
  'open_shop',
  'open_trial_room',
  'print_bill',
  'reset_filters',
  'search_results',
  'shop_catalog',
  'shop_orders',
  'shop_quick_upload',
  'shop_sales',
  'shop_sort',
  'shop_upload',
  'shops_in_area',
  'shops_search',
  'theme_dark',
  'theme_light',
  'unrecognized',
  'view_invoice',
  'welcome',
  'whatsapp_share',
]);

const ROOT_STATIC_CLIPS = new Set([
  ...REGIONAL_STATIC_CLIPS,
  'area_chandni_chowk',
  'area_greater_kailash',
  'area_karol_bagh',
  'area_lajpat_nagar',
  'area_south_ex',
  'cat_all',
  'delivery_card_web',
  'delivery_pos',
  'delivery_receipt_hide',
  'delivery_step1',
  'delivery_step2',
  'delivery_step4',
  'logout',
  'open_login',
  'shop_benefits',
  'theme_toggle',
]);

const STATIC_CLIP_FALLBACKS: Record<string, string> = {
  voice_help: 'welcome',
  lang_switched: 'welcome',
  sort_applied: 'search_results',
  budget_filtered: 'search_results',
  wishlist_toggled: 'explore_tab',
  garment_saved: 'bag_added',
  variant_selected: 'bag_added',
  removed_from_bag: 'open_bag',
  booking_trial: 'open_trial_room',
  order_placed: 'view_invoice',
  shop_fill_upload: 'shop_upload',
  shop_publish_upload: 'shop_quick_upload',
  delivery_item_kept: 'delivery_step3',
  delivery_item_returned: 'delivery_step3',
  delivery_payment_done: 'delivery_next',
  delivery_step1: 'delivery_next',
  delivery_step2: 'delivery_next',
  delivery_step4: 'delivery_next',
  delivery_pos: 'delivery_cash',
  delivery_card_web: 'delivery_upi',
  delivery_receipt_hide: 'close_overlay',
  shop_benefits: 'shop_sales',
  theme_toggle: 'theme_light',
  open_login: 'welcome',
  logout: 'close_overlay',
  cat_all: 'reset_filters',
};

function resolveExistingStaticClipKey(lang: VoiceLang, clipKey: string): string | null {
  const isEnglishFolder = lang === 'en-IN' || lang === 'hinglish';
  if (isEnglishFolder) {
    if (ROOT_STATIC_CLIPS.has(clipKey)) return clipKey;
    const mapped = STATIC_CLIP_FALLBACKS[clipKey];
    return mapped && ROOT_STATIC_CLIPS.has(mapped) ? mapped : null;
  }

  if (clipKey.startsWith('area_')) return 'area_updated';
  if (REGIONAL_STATIC_CLIPS.has(clipKey)) return clipKey;
  const mapped = STATIC_CLIP_FALLBACKS[clipKey];
  return mapped && REGIONAL_STATIC_CLIPS.has(mapped) ? mapped : null;
}

export function resolveVoiceClipUrl(lang: VoiceLang, clipKey: string): string {
  return lang === 'en-IN' || lang === 'hinglish' ? `./voice/${clipKey}.mp3` : `./voice/${lang}/${clipKey}.mp3`;
}

function playAudioUrlWithFallback(url: string, onFallback: () => void): void {
  try {
    const audio = new Audio(url);
    activeAudioPlayer = audio;
    audio.volume = 1.0;
    audio.onerror = onFallback;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(onFallback);
    }
  } catch {
    onFallback();
  }
}

/**
 * 100% Public Regional Voice Output:
 * 1) Plays zero-latency bundled human neural `.mp3` clips (`./voice/...`) across all 10 languages for core actions.
 * 2) Speaks custom/dynamic confirmations (budgets, garment names, shop uploads) via standard W3C Web Speech API
 *    or native Android TTS, falling back to static `.mp3` clips if no OS speech voices are loaded.
 */
export function speakVoiceFeedback(
  text: string,
  enabled: boolean,
  lang: VoiceLang = 'en-IN',
  clipOrOptions?: string | SpeakVoiceOptions
): void {
  if (!enabled || typeof window === 'undefined') return;
  stopSpeakingFeedback();
  const playToken = ttsPlaybackNonce;

  const clipKey = typeof clipOrOptions === 'string' ? clipOrOptions : clipOrOptions?.clipKey;
  const preferDynamicTts = typeof clipOrOptions === 'object' ? Boolean(clipOrOptions?.preferDynamicTts) : false;

  const playStaticThenLocal = () => {
    if (playToken !== ttsPlaybackNonce) return;
    const existingClip = clipKey ? resolveExistingStaticClipKey(lang, clipKey) : null;
    if (existingClip && typeof Audio !== 'undefined') {
      const primaryUrl = resolveVoiceClipUrl(lang, existingClip);
      playAudioUrlWithFallback(primaryUrl, () => {
        if (playToken === ttsPlaybackNonce && text.trim()) {
          speakWithBrowserOrAndroidFallback(text, lang);
        }
      });
      return;
    }
    if (text.trim()) {
      speakWithBrowserOrAndroidFallback(text, lang);
    }
  };

  if (preferDynamicTts && text.trim()) {
    const isStrictRegional = lang !== 'en-IN' && lang !== 'hinglish';
    const hasNativeTts =
      Boolean(window.RivaatAndroid?.speak) ||
      (typeof window.speechSynthesis?.getVoices === 'function' &&
        (isStrictRegional ? Boolean(pickBestNaturalVoice(lang)) : window.speechSynthesis.getVoices().length > 0));
    if (hasNativeTts && speakWithBrowserOrAndroidFallback(text, lang)) {
      return;
    }
  }

  playStaticThenLocal();
}

export async function analyzeVoiceIntentWithGroq(
  transcript: string,
  systemPrompt: string
): Promise<Record<string, unknown> | null> {
  if (typeof window === 'undefined' || !hasCloudApiConfigured()) return null;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch('./api/voice/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript, systemPrompt }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const data = await res.json().catch(() => ({}));
    return data?.analyzed && typeof data.analyzed === 'object'
      ? (data.analyzed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}
