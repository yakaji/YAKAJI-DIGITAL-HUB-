import test from 'node:test';
import assert from 'node:assert/strict';
import { bytesToBase64 } from './fileBase64';

test('bytesToBase64 encodes ASCII and multi-chunk binary arrays accurately', () => {
  const sample = new TextEncoder().encode('Yakaji Digital Hub · 100%');
  assert.equal(bytesToBase64(sample), Buffer.from(sample).toString('base64'));
  assert.equal(bytesToBase64(new Uint8Array(0)), '');

  // Large buffer (> 32KB chunk size) must not overflow call stack
  const large = new Uint8Array(96 * 1024);
  for (let i = 0; i < large.length; i++) {
    large[i] = i % 251;
  }
  assert.equal(bytesToBase64(large), Buffer.from(large).toString('base64'));
});
