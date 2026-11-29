export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: SpeechRecognitionResultListLike;
}

export interface SpeechRecognitionErrorEventLike {
  error?: string;
  message?: string;
}

export interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives?: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

export function getSpeechRecognitionConstructor(
  win: unknown = typeof window !== 'undefined' ? window : undefined
): SpeechRecognitionConstructorLike | null {
  if (!win || typeof win !== 'object') return null;
  const candidate = win as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  const ctor = candidate.SpeechRecognition || candidate.webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as SpeechRecognitionConstructorLike) : null;
}

export function isSpeechDictationSupported(
  win: unknown = typeof window !== 'undefined' ? window : undefined
): boolean {
  return getSpeechRecognitionConstructor(win) !== null;
}

export function normalizeDictatedSpacing(text: string): string {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

export function extractSpeechResultDelta(
  results: SpeechRecognitionResultListLike | null | undefined,
  startIndex = 0
): {
  finalText: string;
  interimText: string;
  nextIndex: number;
} {
  if (!results || typeof results.length !== 'number' || results.length <= 0) {
    return { finalText: '', interimText: '', nextIndex: Math.max(0, startIndex) };
  }

  const finalParts: string[] = [];
  const interimParts: string[] = [];
  let highestContiguousFinal = Math.max(0, startIndex);
  let sawNonFinal = false;

  for (let i = Math.max(0, startIndex); i < results.length; i++) {
    const result = results[i];
    if (!result || !result.length) continue;
    const transcript = normalizeDictatedSpacing(result[0]?.transcript || '');
    if (!transcript) {
      if (result.isFinal && !sawNonFinal) {
        highestContiguousFinal = i + 1;
      }
      continue;
    }

    if (result.isFinal) {
      finalParts.push(transcript);
      if (!sawNonFinal) {
        highestContiguousFinal = i + 1;
      }
    } else {
      sawNonFinal = true;
      interimParts.push(transcript);
    }
  }

  return {
    finalText: finalParts.join(' ').trim(),
    interimText: interimParts.join(' ').trim(),
    nextIndex: highestContiguousFinal,
  };
}

export function joinTextFragments(baseText: string, addition: string, maxLength = 2000): string {
  const base = String(baseText || '');
  const cleanAddition = normalizeDictatedSpacing(addition);
  if (!cleanAddition) {
    return base.slice(0, maxLength);
  }

  const trimmedBaseEnd = base.replace(/\s+$/, '');
  if (!trimmedBaseEnd) {
    return cleanAddition.slice(0, maxLength);
  }

  const startsWithPunctuation = /^[,.;:!?)]/.test(cleanAddition);
  const separator = startsWithPunctuation ? '' : ' ';
  return `${trimmedBaseEnd}${separator}${cleanAddition}`.slice(0, maxLength);
}

export function mergeDictatedText(params: {
  existingText: string;
  finalChunk?: string;
  interimChunk?: string;
  maxLength?: number;
}): {
  committedText: string;
  previewText: string;
} {
  const maxLength = params.maxLength ?? 2000;
  const committedText = joinTextFragments(
    params.existingText,
    params.finalChunk || '',
    maxLength
  );
  const previewText = joinTextFragments(
    committedText,
    params.interimChunk || '',
    maxLength
  );
  return { committedText, previewText };
}

export function mapSpeechErrorMessage(errorCode?: string): string {
  const code = String(errorCode || '').trim().toLowerCase();
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission is blocked. Allow microphone access in your browser settings to dictate messages.';
    case 'audio-capture':
      return 'No working microphone was detected for voice-to-text dictation.';
    case 'no-speech':
      return 'No speech was detected. Try speaking closer to your microphone.';
    case 'network':
      return 'Speech recognition needs an active network connection in this browser.';
    case 'language-not-supported':
      return 'Your browser speech engine does not support the selected language.';
    case 'aborted':
      return '';
    default:
      return 'Voice-to-text dictation stopped unexpectedly. Please try again.';
  }
}
