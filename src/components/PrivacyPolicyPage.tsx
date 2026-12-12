import { useState } from 'react';
import { ArrowLeft, Check, Copy, Mail, MessageCircle, Printer, ShieldCheck } from 'lucide-react';
import {
  PRIVACY_POLICY_META,
  PRIVACY_POLICY_SECTIONS,
  formatPrivacyPolicyPlainText,
} from '../utils/privacyPolicy';

type PrivacyPolicyPageProps = {
  onBackHome: () => void;
  onOpenSupport: () => void;
  onOpenTerms?: () => void;
  onNotice?: (message: string) => void;
};

export function PrivacyPolicyPage({
  onBackHome,
  onOpenSupport,
  onOpenTerms,
  onNotice,
}: PrivacyPolicyPageProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopyPolicy() {
    const text = formatPrivacyPolicyPlainText();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotice?.('Privacy Policy copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        onNotice?.('Privacy Policy copied to clipboard.');
        window.setTimeout(() => setCopied(false), 2600);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  }

  function handlePrintPolicy() {
    window.print();
  }

  return (
    <main className="workspace privacy-workspace">
      <button type="button" className="back-link" onClick={onBackHome}>
        <ArrowLeft size={16} /> Back to marketplace
      </button>

      <header className="privacy-hero-header">
        <div className="privacy-hero-copy">
          <span className="eyebrow">YAKAJI DIGITAL HUB · LEGAL &amp; DATA PROTECTION</span>
          <h1>Privacy Policy</h1>
          <p className="privacy-hero-subtitle">
            Clear standards explaining how {PRIVACY_POLICY_META.marketplaceName} collects, uses,
            secures, and protects personal, order, wallet, crypto, and vendor verification data.
          </p>
          <div className="privacy-meta-line">
            <span>Effective {PRIVACY_POLICY_META.effectiveDate}</span>
            <span aria-hidden="true">·</span>
            <span>Last updated {PRIVACY_POLICY_META.lastUpdated}</span>
            <span aria-hidden="true">·</span>
            <span>Applies to buyers, vendors, affiliates &amp; property users</span>
          </div>
        </div>

        <div className="privacy-hero-actions">
          <button type="button" className="primary-btn" onClick={handleCopyPolicy}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            <span>{copied ? 'Copied Full Policy' : 'Copy Policy Text'}</span>
          </button>
          <button type="button" className="secondary-btn" onClick={handlePrintPolicy}>
            <Printer size={16} />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </header>

      <div className="privacy-layout">
        <aside className="privacy-toc-card" aria-label="Privacy policy sections">
          <div className="privacy-toc-head">
            <ShieldCheck size={17} />
            <span>Contents</span>
          </div>
          <nav className="privacy-toc-nav">
            {PRIVACY_POLICY_SECTIONS.map((section) => (
              <a key={section.id} href={`#privacy-${section.id}`} className="privacy-toc-link">
                <span className="privacy-toc-num tabular">{section.number}</span>
                <span>{section.title}</span>
              </a>
            ))}
          </nav>
          <div className="privacy-toc-contact">
            <b>Privacy Questions?</b>
            <small>Reach our team directly regarding data access, deletion, or compliance.</small>
            {onOpenTerms && (
              <button type="button" className="secondary-btn privacy-support-btn" onClick={onOpenTerms}>
                Read Terms of Service
              </button>
            )}
            <button type="button" className="secondary-btn privacy-support-btn" onClick={onOpenSupport}>
              Open Support Centre
            </button>
          </div>
        </aside>

        <article className="panel privacy-article">
          {PRIVACY_POLICY_SECTIONS.map((section, idx) => (
            <section
              key={section.id}
              id={`privacy-${section.id}`}
              className={idx === 0 ? 'privacy-section is-first' : 'privacy-section'}
            >
              <h2>
                <span className="privacy-section-num tabular">{section.number}.</span>{' '}
                {section.title}
              </h2>
              {section.paragraphs.map((paragraph, pIndex) => (
                <p key={pIndex}>{paragraph}</p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="privacy-list">
                  {section.bullets.map((bullet, bIndex) => {
                    const colonIndex = bullet.indexOf(':');
                    const hasLeadIn = colonIndex > 0 && colonIndex < 44;
                    return (
                      <li key={bIndex}>
                        {hasLeadIn ? (
                          <>
                            <strong>{bullet.slice(0, colonIndex + 1)}</strong>
                            {bullet.slice(colonIndex + 1)}
                          </>
                        ) : (
                          bullet
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ))}

          <section className="privacy-contact-strip" aria-label="Official privacy contact channels">
            <a className="privacy-contact-item" href={`mailto:${PRIVACY_POLICY_META.supportEmail}`}>
              <Mail size={16} />
              <div>
                <small>Privacy &amp; Compliance Email</small>
                <strong>{PRIVACY_POLICY_META.supportEmail}</strong>
              </div>
            </a>
            <a
              className="privacy-contact-item"
              href={PRIVACY_POLICY_META.supportWhatsappHref}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={16} />
              <div>
                <small>WhatsApp Support</small>
                <strong>{PRIVACY_POLICY_META.supportWhatsappDisplay}</strong>
              </div>
            </a>
          </section>
        </article>
      </div>
    </main>
  );
}
