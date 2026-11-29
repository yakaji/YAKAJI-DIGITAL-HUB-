import { Mic, MicOff, Square } from 'lucide-react';

interface DictateComposerButtonProps {
  supported: boolean;
  listening: boolean;
  disabled?: boolean;
  onToggle: () => void;
  compact?: boolean;
}

export function DictateComposerButton({
  supported,
  listening,
  disabled = false,
  onToggle,
  compact = false,
}: DictateComposerButtonProps) {
  const label = !supported
    ? 'Voice-to-text unavailable in this browser'
    : listening
      ? 'Stop voice dictation'
      : 'Dictate message (voice-to-text)';

  return (
    <button
      type="button"
      className={
        'dictate-composer-btn' +
        (listening ? ' is-listening' : '') +
        (compact ? ' is-compact' : '')
      }
      disabled={disabled || !supported}
      onClick={onToggle}
      aria-label={label}
      aria-pressed={listening}
      title={
        !supported
          ? 'Voice-to-text requires a browser supporting the Web Speech API (Chrome, Edge, Safari).'
          : listening
            ? 'Listening — click to stop dictating'
            : 'Speak to type your message (voice-to-text)'
      }
    >
      {!supported ? (
        <MicOff size={15} />
      ) : listening ? (
        <Square size={14} />
      ) : (
        <Mic size={15} />
      )}
      <span>{listening ? 'Stop' : 'Dictate'}</span>
    </button>
  );
}

interface DictationStatusBarProps {
  listening: boolean;
  interimText: string;
  onStop: () => void;
}

export function DictationStatusBar({
  listening,
  interimText,
  onStop,
}: DictationStatusBarProps) {
  if (!listening) return null;

  return (
    <div className="chat-dictation-bar" role="status" aria-live="polite">
      <div className="chat-dictation-status">
        <span className="chat-dictation-dot" aria-hidden="true" />
        <b>Listening…</b>
        <span className="chat-dictation-interim">
          {interimText || 'Speak clearly to dictate into your message'}
        </span>
      </div>
      <button
        type="button"
        className="chat-dictation-done"
        onClick={onStop}
        aria-label="Finish voice dictation"
      >
        Done
      </button>
    </div>
  );
}
