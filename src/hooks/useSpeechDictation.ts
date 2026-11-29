import { useCallback, useEffect, useRef, useState } from 'react';
import {
  extractSpeechResultDelta,
  getSpeechRecognitionConstructor,
  mergeDictatedText,
  mapSpeechErrorMessage,
  type SpeechRecognitionInstanceLike,
} from '../utils/speechDictation';

interface UseSpeechDictationOptions {
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  maxLength?: number;
  lang?: string;
  onError?: (message: string) => void;
}

export function useSpeechDictation({
  value,
  onChange,
  disabled = false,
  maxLength = 2000,
  lang,
  onError,
}: UseSpeechDictationOptions) {
  const [supported, setSupported] = useState<boolean>(() =>
    getSpeechRecognitionConstructor() !== null
  );
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const lastProcessedIndexRef = useRef(0);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const onErrorRef = useRef(onError);
  const manualStopRef = useRef(false);

  valueRef.current = value;
  onChangeRef.current = onChange;
  onErrorRef.current = onError;

  useEffect(() => {
    setSupported(getSpeechRecognitionConstructor() !== null);
  }, []);

  const stopListening = useCallback(() => {
    manualStopRef.current = true;
    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        try {
          rec.abort?.();
        } catch {
          /* ignore cleanup failure */
        }
      }
    }
    recognitionRef.current = null;
    setListening(false);
    setInterimText('');
  }, []);

  useEffect(() => {
    if (disabled && listening) {
      stopListening();
    }
  }, [disabled, listening, stopListening]);

  useEffect(() => {
    return () => {
      manualStopRef.current = true;
      const rec = recognitionRef.current;
      if (rec) {
        try {
          rec.abort?.();
        } catch {
          /* ignore unmount abort */
        }
      }
      recognitionRef.current = null;
    };
  }, []);

  const startListening = useCallback(() => {
    if (disabled || listening) return;
    const SpeechCtor = getSpeechRecognitionConstructor();
    if (!SpeechCtor) {
      setSupported(false);
      onErrorRef.current?.(
        'Voice-to-text dictation is not supported in this browser. Try Chrome, Edge, or Safari, or type your message.'
      );
      return;
    }

    setSupported(true);
    manualStopRef.current = false;
    lastProcessedIndexRef.current = 0;

    try {
      const recognition = new SpeechCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang =
        lang || (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setListening(true);
        setInterimText('');
      };

      recognition.onresult = (event) => {
        const delta = extractSpeechResultDelta(
          event?.results,
          lastProcessedIndexRef.current
        );
        lastProcessedIndexRef.current = delta.nextIndex;
        setInterimText(delta.interimText);

        if (delta.finalText) {
          const { committedText } = mergeDictatedText({
            existingText: valueRef.current,
            finalChunk: delta.finalText,
            maxLength,
          });
          valueRef.current = committedText;
          onChangeRef.current(committedText);
        }
      };

      recognition.onerror = (event) => {
        const msg = mapSpeechErrorMessage(event?.error);
        if (msg && !manualStopRef.current) {
          onErrorRef.current?.(msg);
        }
        if (event?.error !== 'no-speech') {
          recognitionRef.current = null;
          setListening(false);
          setInterimText('');
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setListening(false);
        setInterimText('');
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setInterimText('');
      onErrorRef.current?.('Could not start voice-to-text dictation.');
    }
  }, [disabled, lang, listening, maxLength]);

  const toggleListening = useCallback(() => {
    if (listening) {
      stopListening();
    } else {
      startListening();
    }
  }, [listening, startListening, stopListening]);

  return {
    supported,
    listening,
    interimText,
    startListening,
    stopListening,
    toggleListening,
  };
}
