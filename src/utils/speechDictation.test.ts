import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractSpeechResultDelta,
  getSpeechRecognitionConstructor,
  isSpeechDictationSupported,
  mapSpeechErrorMessage,
  mergeDictatedText,
} from './speechDictation';

test('getSpeechRecognitionConstructor detects standard SpeechRecognition and webkit fallback', () => {
  class FakeSpeech {}
  class FakeWebkitSpeech {}

  assert.equal(getSpeechRecognitionConstructor({ SpeechRecognition: FakeSpeech }), FakeSpeech);
  assert.equal(getSpeechRecognitionConstructor({ webkitSpeechRecognition: FakeWebkitSpeech }), FakeWebkitSpeech);
  assert.equal(getSpeechRecognitionConstructor({}), null);
  assert.equal(isSpeechDictationSupported({ webkitSpeechRecognition: FakeWebkitSpeech }), true);
  assert.equal(isSpeechDictationSupported({}), false);
});

test('extractSpeechResultDelta separates newly finalized transcripts from live interim speech', () => {
  const results = {
    length: 3,
    0: { isFinal: true, length: 1, 0: { transcript: 'already committed' } },
    1: { isFinal: true, length: 1, 0: { transcript: ' hello   seller ' } },
    2: { isFinal: false, length: 1, 0: { transcript: 'is this available' } },
  };

  const delta = extractSpeechResultDelta(results, 1);
  assert.equal(delta.finalText, 'hello seller');
  assert.equal(delta.interimText, 'is this available');
  assert.equal(delta.nextIndex, 2);
});

test('mergeDictatedText appends cleanly with spacing, punctuation, and maxLength cap', () => {
  const first = mergeDictatedText({
    existingText: 'Hi',
    finalChunk: 'is this in stock',
    interimChunk: 'today',
    maxLength: 200,
  });
  assert.equal(first.committedText, 'Hi is this in stock');
  assert.equal(first.previewText, 'Hi is this in stock today');

  const punctuated = mergeDictatedText({
    existingText: 'Looks great',
    finalChunk: ', please reserve one',
    maxLength: 200,
  });
  assert.equal(punctuated.committedText, 'Looks great, please reserve one');

  const capped = mergeDictatedText({
    existingText: '12345',
    finalChunk: '67890',
    maxLength: 8,
  });
  assert.equal(capped.committedText, '12345 67');
});

test('mapSpeechErrorMessage provides clear actionable feedback and ignores manual abort', () => {
  assert.match(mapSpeechErrorMessage('not-allowed'), /Microphone permission/i);
  assert.match(mapSpeechErrorMessage('audio-capture'), /No working microphone/i);
  assert.match(mapSpeechErrorMessage('no-speech'), /No speech/i);
  assert.match(mapSpeechErrorMessage('network'), /network/i);
  assert.equal(mapSpeechErrorMessage('aborted'), '');
});
