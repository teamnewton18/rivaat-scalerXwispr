import { pipeline, env, AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';
import type { VoiceLang } from '../utils/voiceTranslations';

const MODEL_ID = 'onnx-community/whisper-base';

const workerSelf = self as unknown as {
  postMessage: (msg: unknown) => void;
  addEventListener: typeof self.addEventListener;
};

env.allowLocalModels = false;
env.allowRemoteModels = true;
env.useBrowserCache = true;

const WHISPER_LANG_NAME: Record<VoiceLang, string | null> = {
  'en-IN': 'english',
  hinglish: null,
  'hi-IN': 'hindi',
  'bn-IN': 'bengali',
  'te-IN': 'telugu',
  'ta-IN': 'tamil',
  'mr-IN': 'marathi',
  'gu-IN': 'gujarati',
  'kn-IN': 'kannada',
  'ml-IN': 'malayalam',
};

let transcriberPromise: Promise<AutomaticSpeechRecognitionPipeline> | null = null;
const fileProgress = new Map<string, { loaded: number; total: number }>();

function reportDownloadProgress(payload: {
  status?: string;
  file?: string;
  loaded?: number;
  total?: number;
  progress?: number;
}) {
  if (payload.file && typeof payload.loaded === 'number' && typeof payload.total === 'number' && payload.total > 0) {
    fileProgress.set(payload.file, { loaded: payload.loaded, total: payload.total });
    let loadedSum = 0;
    let totalSum = 0;
    for (const item of fileProgress.values()) {
      loadedSum += item.loaded;
      totalSum += item.total;
    }
    const pct = totalSum > 0 ? Math.min(99, Math.round((loadedSum / totalSum) * 100)) : 0;
    workerSelf.postMessage({
      type: 'progress',
      progress: pct,
      detail: `Loading public Open-Source Whisper model (${pct}%)…`,
    });
  } else if (payload.status === 'ready') {
    workerSelf.postMessage({
      type: 'progress',
      progress: 100,
      detail: 'Open-Source Whisper ready.',
    });
  }
}

async function pickPreferredDevice(): Promise<'webgpu' | 'wasm'> {
  try {
    const nav = navigator as unknown as { gpu?: { requestAdapter?: () => Promise<unknown> } };
    if (nav?.gpu?.requestAdapter) {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) return 'webgpu';
    }
  } catch {
    // WebGPU unavailable; fallback to WASM
  }
  return 'wasm';
}

async function getTranscriber(): Promise<AutomaticSpeechRecognitionPipeline> {
  if (transcriberPromise) return transcriberPromise;

  transcriberPromise = (async () => {
    const preferredDevice = await pickPreferredDevice();
    try {
      return await pipeline('automatic-speech-recognition', MODEL_ID, {
        device: preferredDevice,
        dtype: {
          encoder_model: 'q8',
          decoder_model_merged: 'q8',
        },
        progress_callback: (info: { status?: string; file?: string; loaded?: number; total?: number; progress?: number }) =>
          reportDownloadProgress(info),
      });
    } catch {
      if (preferredDevice !== 'wasm') {
        return await pipeline('automatic-speech-recognition', MODEL_ID, {
          device: 'wasm',
          dtype: {
            encoder_model: 'q8',
            decoder_model_merged: 'q8',
          },
          progress_callback: (info: { status?: string; file?: string; loaded?: number; total?: number; progress?: number }) =>
            reportDownloadProgress(info),
        });
      }
      transcriberPromise = null;
      throw new Error('Could not initialize in-browser Open-Source Whisper model.');
    }
  })();

  return transcriberPromise;
}

function cleanRawWhisperOutput(raw: string): string {
  // Remove common Whisper non-speech tokens & blank audio artifacts
  let text = (raw || '')
    .replace(/\[(?:BLANK_AUDIO|SILENCE|MUSIC|APPLAUSE|NOISE|INAUDIBLE)\]/gi, ' ')
    .replace(/\((?:silence|music|noise|inaudible|clicking|beeping)\)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Drop known YouTube/caption silence hallucinations when Whisper fires on ambient room noise
  if (
    /^(?:thanks|thank you)\s+(?:so much\s+)?for\s+watching[.!]*$/i.test(text) ||
    /^(?:please\s+)?subscribe(?:\s+to\s+(?:the|my|our)\s+channel)?[.!]*$/i.test(text) ||
    /^subtitles?\s+(?:by|from)\b/i.test(text) ||
    /\bamara\.org\b/i.test(text)
  ) {
    return '';
  }

  // Collapse Whisper short-clip halving stutter like "hello hello" -> "hello"
  const repeatedPhrase = text.match(/^(.{2,80}?)(?:[\s,;।]+)\1$/i);
  if (repeatedPhrase?.[1]) {
    text = repeatedPhrase[1].trim();
  }
  return text;
}

workerSelf.addEventListener('message', async (event: MessageEvent) => {
  const msg = event.data as
    | { type: 'warmup' }
    | { type: 'transcribe'; id: number; audio: Float32Array; lang: VoiceLang };

  if (msg.type === 'warmup') {
    try {
      await getTranscriber();
      workerSelf.postMessage({ type: 'ready', model: MODEL_ID });
    } catch (err) {
      workerSelf.postMessage({
        type: 'error',
        id: 0,
        message: err instanceof Error ? err.message : 'Whisper warmup failed.',
      });
    }
    return;
  }

  if (msg.type === 'transcribe') {
    try {
      const transcriber = await getTranscriber();
      const whisperLang = WHISPER_LANG_NAME[msg.lang] ?? null;
      const isLongClip = msg.audio.length > 30 * 16000;
      const result = await transcriber(msg.audio, {
        task: 'transcribe',
        temperature: 0,
        ...(whisperLang ? { language: whisperLang } : {}),
        ...(isLongClip ? { chunk_length_s: 30, stride_length_s: 5 } : {}),
        no_repeat_ngram_size: 3,
        repetition_penalty: 1.2,
      });
      const rawText = Array.isArray(result) ? result[0]?.text || '' : result?.text || '';
      const text = cleanRawWhisperOutput(rawText);
      workerSelf.postMessage({
        type: 'result',
        id: msg.id,
        transcript: text,
        model: MODEL_ID,
      });
    } catch (err) {
      workerSelf.postMessage({
        type: 'error',
        id: msg.id,
        message: err instanceof Error ? err.message : 'Transcription failed.',
      });
    }
  }
});
