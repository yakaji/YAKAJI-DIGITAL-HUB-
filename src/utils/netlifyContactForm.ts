export type ContactRole = 'leader' | 'follower';

export const CONTACT_ROLE_OPTIONS: ReadonlyArray<{ value: ContactRole; label: string }> = [
  { value: 'leader', label: 'Leader' },
  { value: 'follower', label: 'Follower' },
];

export type ContactInquiryInput = {
  name: string;
  email: string;
  roles: ContactRole[];
  message: string;
  botField?: string;
};

export type ValidatedContactInquiry = {
  name: string;
  email: string;
  roles: ContactRole[];
  subject: string;
  message: string;
};

const VALID_ROLES = new Set<ContactRole>(['leader', 'follower']);

export function normalizeContactRoles(rawRoles: unknown): ContactRole[] {
  const list = Array.isArray(rawRoles)
    ? rawRoles
    : typeof rawRoles === 'string' && rawRoles.trim()
    ? [rawRoles]
    : [];
  const deduped: ContactRole[] = [];
  for (const item of list) {
    const val = String(item || '').trim().toLowerCase() as ContactRole;
    if (VALID_ROLES.has(val) && !deduped.includes(val)) {
      deduped.push(val);
    }
  }
  return deduped;
}

export function validateContactInquiryInput(
  raw: Record<string, unknown>
): { ok: true; value: ValidatedContactInquiry } | { ok: false; error: string } {
  const name = String(raw.name ?? raw.fullName ?? '').trim();
  const email = String(raw.email ?? '').trim().toLowerCase();
  const roles = normalizeContactRoles(raw.roles ?? raw['role[]'] ?? raw.role);
  const message = String(raw.message ?? '').trim();

  if (name.length < 2 || name.length > 120) {
    return { ok: false, error: 'Please enter your name (2–120 characters).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length < 5 || email.length > 254) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (message.length < 5 || message.length > 5000) {
    return { ok: false, error: 'Please enter a message (at least 5 characters).' };
  }

  const subject = roles.length
    ? `Contact Form (${roles.join(', ')})`
    : 'Contact Form Inquiry';

  return {
    ok: true,
    value: {
      name,
      email,
      roles,
      subject,
      message,
    },
  };
}

export function encodeNetlifyFormBody(input: ContactInquiryInput): string {
  const params = new URLSearchParams();
  params.append('form-name', 'contact');
  if (input.botField) {
    params.append('bot-field', input.botField);
  }
  params.append('name', String(input.name || '').trim());
  params.append('email', String(input.email || '').trim());
  for (const role of normalizeContactRoles(input.roles)) {
    params.append('role[]', role);
  }
  params.append('message', String(input.message || '').trim());
  return params.toString();
}
