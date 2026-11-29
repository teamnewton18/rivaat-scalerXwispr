import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Mic, MicOff, Volume2, VolumeX, X, Send, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { UserRole } from '../types';
import { getSampleCommandsForRole } from '../utils/voiceCommandParser';
import { getVoiceCapabilities } from '../utils/voiceEngine';
import { getVoiceLanguageMeta, VOICE_LANGUAGES, VoiceLang } from '../utils/voiceTranslations';

interface VoiceCommandBarProps {
  isOpen: boolean;
  isListening: boolean;
  lang: VoiceLang;
  ttsEnabled: boolean;
  interimTranscript: string;
  lastTranscript: string;
  feedbackMessage: string | null;
  feedbackKind: 'success' | 'error' | 'info';
  hasReplayableVoice?: boolean;
  currentDashboard: UserRole;
  onClose: () => void;
  onToggleListen: () => void;
  onChangeLang: (lang: VoiceLang) => void;
  onToggleTts: () => void;
  onReplayVoice?: () => void;
  onRunCommandText: (text: string) => void;
}

export const VoiceCommandBar: React.FC<VoiceCommandBarProps> = ({
  isOpen,
  isListening,
  lang,
  ttsEnabled,
  interimTranscript,
  lastTranscript,
  feedbackMessage,
  feedbackKind,
  hasReplayableVoice = false,
  currentDashboard,
  onClose,
  onToggleListen,
  onChangeLang,
  onToggleTts,
  onReplayVoice,
  onRunCommandText,
}) => {
  const [manualText, setManualText] = useState('');
  const capabilities = getVoiceCapabilities();
  const langMeta = getVoiceLanguageMeta(lang);
  const sampleChips = getSampleCommandsForRole(currentDashboard, lang);

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualText.trim();
    if (!cleaned) return;
    onRunCommandText(cleaned);
    setManualText('');
  };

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
            aria-label={isListening ? 'Stop Listening' : 'Start Listening'}
            className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition ${
              isListening
                ? 'bg-emerald-600 text-white ring-4 ring-emerald-500/25 animate-pulse'
                : 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900 hover:opacity-90'
            }`}
          >
            {isListening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>

          <div className="min-w-0">
            <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
              {isListening ? 'Listening… Speak now' : 'Rivaat Voice Assistant'}
            </div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
              {capabilities.mode === 'android-native'
                ? `Android (${langMeta.voicePerson})`
                : `Voice (${langMeta.voicePerson})`}{' '}
              · {langMeta.nativeName}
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

      {/* Live Transcript Box */}
      {(isListening || interimTranscript || lastTranscript) && (
        <div className="px-3 py-2 rounded-xl bg-stone-100/90 dark:bg-stone-900/80 border border-stone-200/80 dark:border-stone-800 text-xs">
          <span className="text-[10px] uppercase tracking-wider text-stone-400 block">
            {isListening ? 'Hearing' : 'Heard'}
          </span>
          <p className="font-medium text-stone-800 dark:text-stone-200 mt-0.5 break-words">
            “{interimTranscript || lastTranscript || 'Speak a command…'}”
          </p>
        </div>
      )}

      {/* Action Feedback with Human Voice Replay */}
      {feedbackMessage && (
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
        <span className="text-[10px] font-medium text-stone-500 dark:text-stone-400 block">
          {currentDashboard === 'customer'
            ? 'Customer-only'
            : currentDashboard === 'shopkeeper'
            ? 'Shopkeeper-only'
            : 'Delivery Partner-only'}{' '}
          commands ({langMeta.nativeName}):
        </span>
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
