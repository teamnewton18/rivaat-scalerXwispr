import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Mic, MicOff, Volume2, VolumeX, X, Send, CheckCircle2, AlertCircle, Info, Loader2, MessageSquare } from 'lucide-react';
import { UserRole } from '../types';
import { getSampleCommandsForRole } from '../utils/voiceCommandParser';
import {
  getVoiceCapabilities,
  isCloudVoiceSupported,
  isOpenWhisperSupported,
  isWebSpeechSupported,
  SelectableMicEngine,
  VoiceEngineMode,
} from '../utils/voiceEngine';
import { getVoiceLanguageMeta, VOICE_LANGUAGES, VoiceLang } from '../utils/voiceTranslations';

export interface VoiceChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  kind?: 'success' | 'error' | 'info';
}

interface VoiceCommandBarProps {
  isOpen: boolean;
  isListening: boolean;
  isPushToTalk?: boolean;
  isTranscribing?: boolean;
  audioLevel?: number;
  engineMode?: VoiceEngineMode;
  preferredEngine?: SelectableMicEngine;
  cloudApiReady?: boolean;
  modelProgress?: { percent: number; detail: string } | null;
  lang: VoiceLang;
  ttsEnabled: boolean;
  interimTranscript: string;
  lastTranscript: string;
  feedbackMessage: string | null;
  feedbackKind: 'success' | 'error' | 'info';
  chatMessages?: VoiceChatMessage[];
  onClearChat?: () => void;
  hasReplayableVoice?: boolean;
  currentDashboard: UserRole;
  onClose: () => void;
  onOpenAssistant?: () => void;
  onToggleListen: () => void;
  onPushToTalkStart?: () => void;
  onPushToTalkEnd?: () => void;
  onCancelPushToTalk?: () => void;
  onChangePreferredEngine?: (engine: SelectableMicEngine) => void;
  onChangeLang: (lang: VoiceLang) => void;
  onToggleTts: () => void;
  onReplayVoice?: () => void;
  onRunCommandText: (text: string) => void;
}

export const VoiceCommandBar: React.FC<VoiceCommandBarProps> = ({
  isOpen,
  isListening,
  isPushToTalk = false,
  isTranscribing = false,
  audioLevel = 0,
  engineMode,
  preferredEngine = isWebSpeechSupported() ? 'web-speech' : 'open-whisper',
  cloudApiReady = false,
  modelProgress = null,
  lang,
  ttsEnabled,
  interimTranscript,
  lastTranscript,
  feedbackMessage,
  feedbackKind,
  chatMessages = [],
  onClearChat,
  hasReplayableVoice = false,
  currentDashboard,
  onClose,
  onOpenAssistant,
  onToggleListen,
  onPushToTalkStart,
  onPushToTalkEnd,
  onCancelPushToTalk,
  onChangePreferredEngine,
  onChangeLang,
  onToggleTts,
  onReplayVoice,
  onRunCommandText,
}) => {
  const [manualText, setManualText] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const spaceHeldRef = useRef(false);
  const pttPointerDownAtRef = useRef<number>(0);
  const pttStartRef = useRef(onPushToTalkStart);
  const pttEndRef = useRef(onPushToTalkEnd);
  pttStartRef.current = onPushToTalkStart;
  pttEndRef.current = onPushToTalkEnd;

  const capabilities = getVoiceCapabilities(preferredEngine);
  const activeMode = engineMode || capabilities.mode;
  const webSpeechReady = isWebSpeechSupported();
  const openWhisperReady = isOpenWhisperSupported();
  const cloudSupported = cloudApiReady && isCloudVoiceSupported();
  const hasEngineOptions =
    activeMode !== 'android-native' &&
    [webSpeechReady, openWhisperReady, cloudSupported].filter(Boolean).length > 1;
  const langMeta = getVoiceLanguageMeta(lang);
  const sampleChips = getSampleCommandsForRole(currentDashboard, lang);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chatMessages.length]);

  useEffect(() => {
    if (!isOpen || !pttStartRef.current || !pttEndRef.current) return;
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || target.isContentEditable;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target) || isTypingTarget(document.activeElement)) return;
      e.preventDefault();
      if (!spaceHeldRef.current) {
        spaceHeldRef.current = true;
        pttStartRef.current?.();
      }
    };
    const releaseSpace = () => {
      if (!spaceHeldRef.current) return;
      spaceHeldRef.current = false;
      pttEndRef.current?.();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') releaseSpace();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseSpace);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseSpace);
      releaseSpace();
    };
  }, [isOpen]);

  if (!isOpen) {
    if (!onPushToTalkStart || !onPushToTalkEnd) return null;
    const floatingOrb = (
      <div className="no-print fixed bottom-[76px] left-1/2 -translate-x-1/2 md:bottom-6 md:right-6 md:left-auto md:translate-x-0 z-[45] flex flex-col items-center md:items-end gap-2">
        {(isListening || isTranscribing) && (
          <div className="px-3 py-1.5 rounded-full bg-stone-900/95 dark:bg-stone-100/95 text-stone-50 dark:text-stone-900 text-[11px] font-semibold shadow-lg whitespace-nowrap animate-fade-in">
            {isTranscribing
              ? 'Transcribing speech…'
              : isPushToTalk
              ? 'Release to Send · Speak now'
              : 'Listening…'}
          </div>
        )}
        <button
          type="button"
          disabled={isTranscribing}
          onPointerDown={(e) => {
            if (e.button !== 0 || isTranscribing) return;
            e.preventDefault();
            pttPointerDownAtRef.current = Date.now();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore pointer capture fallback
            }
            onPushToTalkStart();
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            try {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            } catch {
              // ignore
            }
            const heldMs = pttPointerDownAtRef.current ? Date.now() - pttPointerDownAtRef.current : 0;
            pttPointerDownAtRef.current = 0;
            if (heldMs < 180) {
              onCancelPushToTalk?.();
              onOpenAssistant?.();
            } else {
              onPushToTalkEnd();
            }
          }}
          onPointerCancel={() => {
            pttPointerDownAtRef.current = 0;
            onCancelPushToTalk?.();
          }}
          onContextMenu={(e) => e.preventDefault()}
          aria-label="Floating Push to Talk"
          title="Hold to speak (Push-to-Talk) · Tap to open Voice Assistant"
          className={`select-none touch-none w-12 h-12 md:w-14 md:h-14 rounded-full flex items-center justify-center shadow-2xl border-2 transition-all cursor-pointer ${
            isTranscribing
              ? 'bg-amber-600 border-amber-300 text-white cursor-wait scale-100'
              : isListening && isPushToTalk
              ? 'bg-emerald-600 border-emerald-200 text-white scale-110 ring-4 ring-emerald-500/35'
              : 'bg-[#221D19] dark:bg-amber-700 hover:bg-stone-800 dark:hover:bg-amber-600 border-amber-500/60 dark:border-amber-300/70 text-amber-100 dark:text-stone-50 hover:scale-105'
          }`}
        >
          {isTranscribing ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Mic className={`w-5 h-5 md:w-6 md:h-6 ${isListening && isPushToTalk ? 'animate-pulse' : ''}`} />
          )}
        </button>
      </div>
    );
    return createPortal(floatingOrb, document.body);
  }

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualText.trim();
    if (!cleaned) return;
    onRunCommandText(cleaned);
    setManualText('');
  };

  const engineLabel =
    activeMode === 'groq-api'
      ? `Groq Whisper (${langMeta.voicePerson})`
      : activeMode === 'android-native'
      ? `Android (${langMeta.voicePerson})`
      : activeMode === 'open-whisper'
      ? `Public Whisper (${langMeta.voicePerson})`
      : `Browser Mic (${langMeta.voicePerson})`;

  const levelPct = Math.round(Math.min(1, Math.max(0.08, audioLevel)) * 100);

  const content = (
    <aside
      aria-label="Voice Assistant"
      className="no-print fixed bottom-20 md:bottom-6 right-3 sm:right-6 z-[70] w-[calc(100vw-1.5rem)] max-w-sm bg-[#FCF9F4] dark:bg-[#25211E] text-stone-900 dark:text-stone-100 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl p-4 space-y-3 animate-fade-in"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onToggleListen}
            disabled={isTranscribing}
            aria-label={isListening ? 'Stop Listening' : 'Start Listening'}
            className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition ${
              isTranscribing
                ? 'bg-amber-600 text-white cursor-wait'
                : isListening
                ? 'bg-emerald-600 text-white ring-4 ring-emerald-500/25 animate-pulse'
                : 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 hover:opacity-90'
            }`}
          >
            {isTranscribing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isListening ? (
              <Mic className="w-4 h-4" />
            ) : (
              <MicOff className="w-4 h-4" />
            )}
          </button>

          <div className="min-w-0">
            <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
              {isTranscribing
                ? activeMode === 'groq-api'
                  ? 'Transcribing speech…'
                  : 'Transcribing locally…'
                : isPushToTalk && isListening
                ? 'Holding Mic · Speak now'
                : isListening
                ? 'Listening… Speak now'
                : 'Rivaat Voice Assistant'}
            </div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate flex items-center gap-1.5">
              {(activeMode === 'groq-api' || activeMode === 'open-whisper') && (
                <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex-shrink-0">
                  {activeMode === 'groq-api' ? 'Groq API' : 'Open Whisper'}
                </span>
              )}
              <span className="truncate">
                {engineLabel} · {langMeta.nativeName}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <select
            aria-label="Voice Language"
            value={lang}
            onChange={(e) => onChangeLang(e.target.value as VoiceLang)}
            className="px-1.5 py-1 rounded-lg border border-stone-300/80 dark:border-stone-700 bg-white dark:bg-stone-900 text-[11px] font-semibold text-stone-800 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-600 cursor-pointer max-w-[96px]"
          >
            {VOICE_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.shortLabel} · {l.nativeName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onToggleTts}
            aria-label={ttsEnabled ? 'Mute voice replies' : 'Enable voice replies'}
            title={ttsEnabled ? 'Human voice replies ON' : 'Voice replies muted'}
            className="p-1.5 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
          >
            {ttsEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Voice Assistant"
            className="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mic Engine Switch */}
      {hasEngineOptions && onChangePreferredEngine && (
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span className="text-stone-500 dark:text-stone-400 font-medium truncate">Mic Engine</span>
          <div className="inline-flex rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-900 p-0.5 flex-shrink-0">
            {cloudSupported && (
              <button
                type="button"
                onClick={() => onChangePreferredEngine('groq-api')}
                className={`px-1.5 py-0.5 rounded-md font-semibold transition ${
                  preferredEngine === 'groq-api'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                }`}
              >
                Groq API
              </button>
            )}
            {openWhisperReady && (
              <button
                type="button"
                onClick={() => onChangePreferredEngine('open-whisper')}
                className={`px-1.5 py-0.5 rounded-md font-semibold transition ${
                  preferredEngine === 'open-whisper'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                }`}
              >
                Open Whisper
              </button>
            )}
            {webSpeechReady && (
              <button
                type="button"
                onClick={() => onChangePreferredEngine('web-speech')}
                className={`px-1.5 py-0.5 rounded-md font-semibold transition ${
                  preferredEngine === 'web-speech'
                    ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                }`}
              >
                Browser Mic
              </button>
            )}
          </div>
        </div>
      )}

      {modelProgress && modelProgress.percent > 0 && modelProgress.percent < 100 && (
        <div className="space-y-1 px-2.5 py-1.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50">
          <div className="flex items-center justify-between text-[10px] font-medium text-amber-900 dark:text-amber-200">
            <span className="truncate">{modelProgress.detail}</span>
            <span className="tabular-nums">{modelProgress.percent}%</span>
          </div>
          <div className="h-1 rounded-full bg-amber-200/70 dark:bg-amber-900/60 overflow-hidden">
            <div
              className="h-full bg-amber-700 dark:bg-amber-400 transition-all duration-150"
              style={{ width: `${modelProgress.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* Live Mic Level Bar (when Tap-to-Listen is active) */}
      {isListening && !isPushToTalk && (activeMode === 'groq-api' || activeMode === 'open-whisper') && (
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50">
          <div className="flex-1 h-1.5 rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
            <div
              className="h-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-75"
              style={{ width: `${levelPct}%` }}
            />
          </div>
          <button
            type="button"
            onClick={onToggleListen}
            className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-700 text-white hover:bg-emerald-800 transition"
          >
            Done
          </button>
        </div>
      )}

      {/* Live Transcript Box */}
      {(isListening || isTranscribing || interimTranscript || lastTranscript) && (
        <div className="px-3 py-2 rounded-xl bg-stone-100/90 dark:bg-stone-900/80 border border-stone-200/80 dark:border-stone-800 text-xs">
          <span className="text-[10px] uppercase tracking-wider text-stone-400 block">
            {isTranscribing ? 'Transcribing' : isListening ? 'Hearing' : 'Heard'}
          </span>
          <p className="font-medium text-stone-800 dark:text-stone-200 mt-0.5 break-words">
            “
            {isTranscribing
              ? activeMode === 'groq-api'
                ? 'Transcribing speech via Groq Whisper API…'
                : 'Transcribing audio locally with Open Whisper…'
              : interimTranscript || lastTranscript || 'Speak a command…'}
            ”
          </p>
        </div>
      )}

      {/* Interactive AI Chatbot Thread */}
      {chatMessages.length > 0 && (
        <div
          aria-label="Assistant chat history"
          className="max-h-44 overflow-y-auto space-y-2 pr-1 pt-0.5"
        >
          {chatMessages.map((msg, idx) => {
            const isLastAssistant = msg.sender === 'assistant' && idx === chatMessages.length - 1;
            if (msg.sender === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 px-3 py-1.5 text-xs break-words">
                    {msg.text}
                  </div>
                </div>
              );
            }
            const bubbleTone =
              msg.kind === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200'
                : msg.kind === 'info'
                ? 'bg-stone-100 dark:bg-stone-900/90 border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200'
                : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200';
            return (
              <div key={msg.id} className="flex justify-start">
                <div className={`max-w-[92%] rounded-2xl rounded-tl-sm border px-3 py-2 text-xs flex items-start gap-2 ${bubbleTone}`}>
                  {msg.kind === 'error' ? (
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  ) : msg.kind === 'info' ? (
                    <MessageSquare className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  )}
                  <span className="break-words leading-relaxed">{msg.text}</span>
                  {isLastAssistant && hasReplayableVoice && onReplayVoice && (
                    <button
                      type="button"
                      onClick={onReplayVoice}
                      title="Replay voice reply"
                      aria-label="Replay voice reply"
                      className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 transition flex-shrink-0"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={chatEndRef} />
        </div>
      )}

      {/* Action / Status Banner (when chat is empty or transient engine/mic notice is newer than chat) */}
      {feedbackMessage &&
        (chatMessages.length === 0 ||
          chatMessages[chatMessages.length - 1]?.text !== feedbackMessage) && (
        <div
          className={`px-3 py-2 rounded-xl text-xs flex items-start justify-between gap-2 border ${
            feedbackKind === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200'
              : feedbackKind === 'info'
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            {feedbackKind === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            ) : feedbackKind === 'info' ? (
              <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            )}
            <span>{feedbackMessage}</span>
          </div>
          {hasReplayableVoice && onReplayVoice && (
            <button
              type="button"
              onClick={onReplayVoice}
              title="Replay voice reply"
              aria-label="Replay voice reply"
              className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 transition flex-shrink-0"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Push-to-Talk Hold Button (mouse, touch & Spacebar) */}
      {onPushToTalkStart && onPushToTalkEnd && (
        <button
          type="button"
          disabled={isTranscribing}
          onPointerDown={(e) => {
            if (e.button !== 0 || isTranscribing) return;
            e.preventDefault();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore pointer capture fallback
            }
            onPushToTalkStart();
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            try {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            } catch {
              // ignore
            }
            onPushToTalkEnd();
          }}
          onPointerCancel={() => onPushToTalkEnd()}
          onKeyDown={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !isTranscribing) {
              e.preventDefault();
              onPushToTalkStart();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              onPushToTalkEnd();
            }
          }}
          aria-label="Push to talk"
          aria-pressed={Boolean(isPushToTalk && isListening)}
          className={`w-full select-none touch-none py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${
            isTranscribing
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 cursor-wait'
              : isPushToTalk && isListening
              ? 'bg-emerald-700 text-white border-emerald-600 shadow-lg ring-4 ring-emerald-500/25'
              : 'bg-stone-900 dark:bg-amber-700 text-stone-50 border-stone-800 dark:border-amber-600 hover:opacity-95 active:scale-[0.99]'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Mic className={`w-3.5 h-3.5 flex-shrink-0 ${isPushToTalk && isListening ? 'animate-pulse' : ''}`} />
            <span className="truncate">
              {isTranscribing
                ? 'Transcribing speech…'
                : isPushToTalk && isListening
                ? 'Release to Send'
                : 'Hold to Talk'}
            </span>
          </span>
          <span className="text-[10px] font-medium opacity-85 px-1.5 py-0.5 rounded bg-white/15 flex-shrink-0 tabular-nums">
            {isPushToTalk && isListening ? `${Math.max(10, levelPct)}% mic` : 'Hold Space'}
          </span>
        </button>
      )}

      {/* Type Fallback Input */}
      <form onSubmit={handleManualSubmit} className="flex items-center gap-1.5">
        <input
          type="text"
          value={manualText}
          onChange={(e) => setManualText(e.target.value)}
          placeholder={langMeta.placeholder}
          className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300/80 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 text-xs focus:outline-none focus:ring-1 focus:ring-amber-600"
        />
        <button
          type="submit"
          aria-label="Run voice command text"
          className="px-2.5 py-1.5 rounded-lg bg-stone-900 dark:bg-amber-600 text-white text-xs font-semibold hover:opacity-90 transition flex items-center gap-1 flex-shrink-0"
        >
          <Send className="w-3 h-3" />
        </button>
      </form>

      {/* Localized Quick Command Suggestions */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-medium text-stone-500 dark:text-stone-400">
          <span>
            {currentDashboard === 'customer'
              ? 'Customer-only'
              : currentDashboard === 'shopkeeper'
              ? 'Shopkeeper-only'
              : 'Delivery Partner-only'}{' '}
            commands ({langMeta.nativeName}):
          </span>
          {chatMessages.length > 0 && onClearChat && (
            <button
              type="button"
              onClick={onClearChat}
              className="text-stone-500 hover:text-stone-900 dark:hover:text-stone-200 underline underline-offset-2"
            >
              Clear chat
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {sampleChips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => onRunCommandText(chip)}
              className="px-2.5 py-1 rounded-full bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 text-[11px] font-medium border border-stone-200/80 dark:border-stone-700 transition"
            >
              “{chip}”
            </button>
          ))}
        </div>
      </div>
    </aside>
  );

  return createPortal(content, document.body);
};
