import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeNetlifyFormBody,
  normalizeContactRoles,
  validateContactInquiryInput,
} from './netlifyContactForm';

describe('netlifyContactForm helpers', () => {
  it('validates contact inquiry input and builds subject from selected roles', () => {
    const result = validateContactInquiryInput({
      name: '  Amina Bello  ',
      email: 'AMINA@EXAMPLE.COM ',
      roles: ['leader', 'follower', 'invalid' as never],
      message: 'Hello, I would like to partner with Yakaji Digital Hub.',
    });

    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.name, 'Amina Bello');
      assert.equal(result.value.email, 'amina@example.com');
      assert.deepEqual(result.value.roles, ['leader', 'follower']);
      assert.equal(result.value.subject, 'Contact Form (leader, follower)');
    }
  });

  it('rejects missing name, invalid email, and too-short messages', () => {
    assert.equal(
      validateContactInquiryInput({ name: 'A', email: 'a@b.com', roles: [], message: 'Hello there' }).ok,
      false
    );
    assert.equal(
      validateContactInquiryInput({ name: 'Amina', email: 'bad-email', roles: [], message: 'Hello there' }).ok,
      false
    );
    assert.equal(
      validateContactInquiryInput({ name: 'Amina', email: 'a@b.com', roles: [], message: 'Hi' }).ok,
      false
    );
  });

  it('encodes form-name, name, email, multi-select role[], and message for Netlify Forms', () => {
    const body = encodeNetlifyFormBody({
      name: 'Musa Ibrahim',
      email: 'musa@example.com',
      roles: ['leader', 'follower'],
      message: 'Testing Netlify contact form submission.',
    });

    const decoded = new URLSearchParams(body);
    assert.equal(decoded.get('form-name'), 'contact');
    assert.equal(decoded.get('name'), 'Musa Ibrahim');
    assert.equal(decoded.get('email'), 'musa@example.com');
    assert.deepEqual(decoded.getAll('role[]'), ['leader', 'follower']);
    assert.equal(decoded.get('message'), 'Testing Netlify contact form submission.');
  });

  it('deduplicates and normalizes roles safely', () => {
    assert.deepEqual(normalizeContactRoles(['Leader', 'leader', 'FOLLOWER']), [
      'leader',
      'follower',
    ]);
  });
});
