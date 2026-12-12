import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TERMS_OF_SERVICE_META,
  TERMS_OF_SERVICE_SECTIONS,
  formatTermsOfServicePlainText,
  isTermsOfServicePath,
} from './termsOfService';

test('isTermsOfServicePath matches /terms-of-service, /terms, and /terms-and-conditions', () => {
  assert.equal(isTermsOfServicePath('/terms-of-service'), true);
  assert.equal(isTermsOfServicePath('/terms-of-service/'), true);
  assert.equal(isTermsOfServicePath('/terms'), true);
  assert.equal(isTermsOfServicePath('/terms-and-conditions'), true);
  assert.equal(isTermsOfServicePath('/TERMS/'), true);
  assert.equal(isTermsOfServicePath('/privacy-policy'), false);
  assert.equal(isTermsOfServicePath('/'), false);
});

test('terms of service covers payments, refunds, vendor KYC, wallet caps, affiliates, and contacts', () => {
  assert.ok(TERMS_OF_SERVICE_SECTIONS.length >= 10);
  const fullText = formatTermsOfServicePlainText();
  assert.match(fullText, /Yakaji Digital Hub/);
  assert.match(fullText, /Paystack/);
  assert.match(fullText, /USDT/);
  assert.match(fullText, /48 hours/);
  assert.match(fullText, /10 USDT/);
  assert.match(fullText, /₦5,000/);
  assert.match(fullText, /yakajidigitalhub@gmail\.com/);
  assert.match(fullText, /234 904 249 7253/);
  assert.equal(TERMS_OF_SERVICE_META.canonicalPath, '/terms-of-service');
});
