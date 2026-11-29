import { VoiceLang } from './voiceTranslations';

export type { VoiceLang } from './voiceTranslations';

export interface VoiceListenCallbacks {
  lang?: VoiceLang;
  onInterim?: (text: string) => void;
  onResult: (transcript: string) => void;
  onError?: (message: string, code?: string) => void;
  onEnd?: () => void;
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

let activeRecognition: SpeechRecognitionLike | null = null;
let activeCallbacks: VoiceListenCallbacks | null = null;
let activeAudioPlayer: HTMLAudioElement | null = null;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function getVoiceCapabilities(): {
  supported: boolean;
  mode: 'android-native' | 'web-speech' | 'text-fallback';
} {
  if (typeof window !== 'undefined' && window.RivaatAndroid?.startVoiceRecognition) {
    return { supported: true, mode: 'android-native' };
  }
  if (getSpeechCtor()) {
    return { supported: true, mode: 'web-speech' };
  }
  return { supported: false, mode: 'text-fallback' };
}

export function registerNativeVoiceBridgeHandlers(): void {
  if (typeof window === 'undefined') return;

  window.__onRivaatVoiceNativeResult = (transcript: string, isFinal: boolean) => {
    const clean = (transcript || '').trim();
    if (!clean || !activeCallbacks) return;
    if (isFinal) {
      const cb = activeCallbacks;
      activeCallbacks = null;
      cb.onResult(clean);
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

export function startVoiceListening(callbacks: VoiceListenCallbacks): () => void {
  stopVoiceListening();
  registerNativeVoiceBridgeHandlers();
  activeCallbacks = callbacks;

  const lang = callbacks.lang || 'en-IN';
  const speechLocale = lang === 'hinglish' ? 'en-IN' : lang;

  // 1. Native Android SpeechRecognizer inside Capacitor APK
  if (typeof window !== 'undefined' && window.RivaatAndroid?.startVoiceRecognition) {
    try {
      window.RivaatAndroid.startVoiceRecognition(speechLocale);
      return () => stopVoiceListening();
    } catch {
      // Fallback cleanly to web check
    }
  }

  // 2. Browser Web Speech API
  const Ctor = getSpeechCtor();
  if (!Ctor) {
    activeCallbacks = null;
    callbacks.onError?.(
      'Live mic is unavailable in this browser. Type a command or tap any quick button below — human voice replies are active!',
      'unsupported'
    );
    callbacks.onEnd?.();
    return () => {};
  }

  const recognition = new Ctor();
  activeRecognition = recognition;
  recognition.lang = speechLocale;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  let finished = false;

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
      callbacks.onInterim?.(interimText.trim());
    }

    if (finalText.trim() && !finished) {
      finished = true;
      activeRecognition = null;
      activeCallbacks = null;
      callbacks.onResult(finalText.trim());
      callbacks.onEnd?.();
    }
  };

  recognition.onerror = (event) => {
    if (finished) return;
    finished = true;
    activeRecognition = null;
    activeCallbacks = null;
    const errorMap: Record<string, string> = {
      'not-allowed': 'Microphone permission denied. Please allow mic access or use quick command buttons below.',
      'no-speech': 'No speech detected. Tap the mic and speak clearly, or tap a button below.',
      'audio-capture': 'No microphone found on this device. You can still type or tap commands below.',
      network:
        'Live speech-to-text is blocked in this embedded browser. Type or tap a command below, or use Google Chrome / Android APK — human voice replies work everywhere!',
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

  return () => stopVoiceListening();
}

export function stopVoiceListening(): void {
  activeCallbacks = null;

  if (typeof window !== 'undefined' && window.RivaatAndroid?.stopVoiceRecognition) {
    try {
      window.RivaatAndroid.stopVoiceRecognition();
    } catch {
      // ignore
    }
  }

  if (activeRecognition) {
    try {
      activeRecognition.stop();
    } catch {
      // ignore
    }
    activeRecognition = null;
  }
}

export function stopSpeakingFeedback(): void {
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

  const langPrefix = lang.split('-')[0].toLowerCase();
  const scored = voices.map((v) => {
    const vLang = v.lang.toLowerCase();
    const nameLower = `${v.name} ${vLang}`.toLowerCase();
    let score = 0;
    if (vLang === lang.toLowerCase()) score += 70;
    else if (vLang.startsWith(langPrefix)) score += 45;
    preferredKeywords.forEach((kw, idx) => {
      if (nameLower.includes(kw)) score += 50 - idx;
    });
    if (!v.localService) score += 8;
    return { voice: v, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.score > 0 ? scored[0].voice : voices[0];
}

function speakWithBrowserOrAndroidFallback(text: string, lang: VoiceLang): void {
  if (!text.trim() || typeof window === 'undefined') return;
  const ttsLang: VoiceLang = lang === 'hinglish' ? 'en-IN' : lang;

  if (window.RivaatAndroid?.speak) {
    try {
      window.RivaatAndroid.speak(text, ttsLang);
      return;
    } catch {
      // fallback below
    }
  }

  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const selectedVoice = pickBestNaturalVoice(ttsLang);
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
      utterance.lang = ttsLang;
      utterance.rate = 0.99;
      utterance.pitch = 1.02;
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore synthesis failure
    }
  }
}

export function resolveVoiceClipUrl(lang: VoiceLang, clipKey: string): string {
  return lang === 'en-IN' || lang === 'hinglish' ? `./voice/${clipKey}.mp3` : `./voice/${lang}/${clipKey}.mp3`;
}

/**
 * Speaks feedback in genuine human neural voice (`./voice/<lang>/<clipKey>.mp3`),
 * falling back cleanly to regional area generic clip or Indian/Neural TTS if unavailable.
 */
export function speakVoiceFeedback(
  text: string,
  enabled: boolean,
  lang: VoiceLang = 'en-IN',
  clipKey?: string
): void {
  if (!enabled || typeof window === 'undefined') return;
  stopSpeakingFeedback();

  if (clipKey && typeof Audio !== 'undefined') {
    const normalizedClip =
      lang !== 'en-IN' && lang !== 'hinglish' && clipKey.startsWith('area_')
        ? 'area_updated'
        : clipKey;
    const primaryUrl = resolveVoiceClipUrl(lang, normalizedClip);

    const tryFallback = () => {
      if (text.trim()) speakWithBrowserOrAndroidFallback(text, lang);
    };

    try {
      const audio = new Audio(primaryUrl);
      activeAudioPlayer = audio;
      audio.volume = 1.0;
      audio.onerror = tryFallback;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(tryFallback);
      }
      return;
    } catch {
      tryFallback();
      return;
    }
  }

  if (text.trim()) {
    speakWithBrowserOrAndroidFallback(text, lang);
  }
}
