import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRIVACY_POLICY_META,
  PRIVACY_POLICY_SECTIONS,
  formatPrivacyPolicyPlainText,
  isPrivacyPolicyPath,
} from './privacyPolicy';

test('isPrivacyPolicyPath matches /privacy-policy and /privacy with or without trailing slash', () => {
  assert.equal(isPrivacyPolicyPath('/privacy-policy'), true);
  assert.equal(isPrivacyPolicyPath('/privacy-policy/'), true);
  assert.equal(isPrivacyPolicyPath('/privacy'), true);
  assert.equal(isPrivacyPolicyPath('/PRIVACY/'), true);
  assert.equal(isPrivacyPolicyPath('/'), false);
  assert.equal(isPrivacyPolicyPath('/contact'), false);
  assert.equal(isPrivacyPolicyPath('/privacy-settings'), false);
});

test('privacy policy covers core Yakaji Digital Hub data flows and official contacts', () => {
  assert.ok(PRIVACY_POLICY_SECTIONS.length >= 8);
  const fullText = formatPrivacyPolicyPlainText();
  assert.match(fullText, /Yakaji Digital Hub/);
  assert.match(fullText, /Paystack/);
  assert.match(fullText, /USDT/);
  assert.match(fullText, /CAC|KYC/);
  assert.match(fullText, /yakajidigitalhub@gmail\.com/);
  assert.match(fullText, /234 904 249 7253/);
  assert.equal(PRIVACY_POLICY_META.canonicalPath, '/privacy-policy');
});
