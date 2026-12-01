import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { api } from '../lib/appdeploy-client';
import {
  CONTACT_ROLE_OPTIONS,
  encodeNetlifyFormBody,
  validateContactInquiryInput,
  type ContactRole,
} from '../utils/netlifyContactForm';

type NetlifyContactFormProps = {
  defaultName?: string;
  defaultEmail?: string;
  onSuccess?: (message: string) => void;
};

export function NetlifyContactForm({
  defaultName = '',
  defaultEmail = '',
  onSuccess,
}: NetlifyContactFormProps) {
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [roles, setRoles] = useState<ContactRole[]>(['leader']);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [sentNotice, setSentNotice] = useState('');

  useEffect(() => {
    if (defaultName && !name) setName(defaultName);
  }, [defaultName, name]);

  useEffect(() => {
    if (defaultEmail && !email) setEmail(defaultEmail);
  }, [defaultEmail, email]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg('');
    setSentNotice('');

    const checked = validateContactInquiryInput({
      name,
      email,
      roles,
      message,
    });
    if (!checked.ok) {
      setErrorMsg(checked.error);
      return;
    }

    setSubmitting(true);
    try {
      const formBody = encodeNetlifyFormBody({
        name: checked.value.name,
        email: checked.value.email,
        roles: checked.value.roles,
        message: checked.value.message,
      });

      const [netlifyRes, backendRes] = await Promise.allSettled([
        fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formBody,
        }),
        api.post('/api/inquiries', {
          name: checked.value.name,
          email: checked.value.email,
          roles: checked.value.roles,
          message: checked.value.message,
        }),
      ]);

      const backendSaved = backendRes.status === 'fulfilled';
      const netlifySaved =
        netlifyRes.status === 'fulfilled' &&
        netlifyRes.value.ok &&
        !netlifyRes.value.headers.get('content-type')?.includes('text/html');

      if (!backendSaved && !netlifySaved) {
        if (backendRes.status === 'rejected') {
          throw backendRes.reason;
        }
        throw new Error('Could not send your message. Please try again.');
      }

      const okMsg = 'Your message has been sent successfully. Our team will get back to you shortly.';
      setSentNotice(okMsg);
      setMessage('');
      onSuccess?.(okMsg);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to send your message right now.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel contact-form-panel" id="contact-form" aria-label="Contact Us Form">
      <div className="panel-title">
        <div>
          <span className="eyebrow">CONTACT INQUIRY</span>
          <h2>Send Us a Message</h2>
          <p>
            Submit your contact details, role, and inquiry below. Submissions work with Netlify Forms and save directly to our inquiry database.
          </p>
        </div>
      </div>

      {errorMsg && <div className="auth-alert auth-alert-error">{errorMsg}</div>}
      {sentNotice && (
        <div className="auth-alert auth-alert-success">
          <CheckCircle2 size={16} />
          <span>{sentNotice}</span>
        </div>
      )}

      <form
        className="form-panel netlify-contact-form"
        name="contact"
        method="POST"
        data-netlify="true"
        netlify-honeypot="bot-field"
        onSubmit={handleSubmit}
      >
        <input type="hidden" name="form-name" value="contact" />

        <label>
          Your Name:
          <input
            type="text"
            name="name"
            required
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter your full name"
          />
        </label>

        <label>
          Your Email:
          <input
            type="email"
            name="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />
        </label>

        <label className="full-field">
          Your Role:
          <select
            name="role[]"
            multiple
            size={2}
            value={roles}
            onChange={(e) => {
              const selected = Array.from(e.target.selectedOptions).map(
                (opt) => opt.value as ContactRole
              );
              setRoles(selected);
            }}
          >
            {CONTACT_ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <small className="muted">Hold Ctrl / Cmd to select multiple roles (Leader, Follower).</small>
        </label>

        <label className="full-field">
          Message:
          <textarea
            name="message"
            required
            minLength={5}
            maxLength={5000}
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your question, feedback, or inquiry..."
          />
        </label>

        <button type="submit" className="primary-btn" disabled={submitting}>
          <Send size={15} /> {submitting ? 'Sending...' : 'Send'}
        </button>
      </form>
    </section>
  );
}
