import { useState } from 'react';
import { ArrowLeft, Check, Copy, FileText, Mail, MessageCircle, Printer } from 'lucide-react';
import {
  TERMS_OF_SERVICE_META,
  TERMS_OF_SERVICE_SECTIONS,
  formatTermsOfServicePlainText,
} from '../utils/termsOfService';

type TermsOfServicePageProps = {
  onBackHome: () => void;
  onOpenSupport: () => void;
  onOpenPrivacy: () => void;
  onNotice?: (message: string) => void;
};

export function TermsOfServicePage({
  onBackHome,
  onOpenSupport,
  onOpenPrivacy,
  onNotice,
}: TermsOfServicePageProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopyTerms() {
    const text = formatTermsOfServicePlainText();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotice?.('Terms of Service copied to clipboard.');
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
        onNotice?.('Terms of Service copied to clipboard.');
        window.setTimeout(() => setCopied(false), 2600);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  }

  function handlePrintTerms() {
    window.print();
  }

  return (
    <main className="workspace privacy-workspace">
      <button type="button" className="back-link" onClick={onBackHome}>
        <ArrowLeft size={16} /> Back to marketplace
      </button>

      <header className="privacy-hero-header">
        <div className="privacy-hero-copy">
          <span className="eyebrow">YAKAJI DIGITAL HUB · MARKETPLACE AGREEMENT</span>
          <h1>Terms of Service</h1>
          <p className="privacy-hero-subtitle">
            Clear rules and conditions governing purchases, digital deliveries, wallets, crypto &amp;
            Naira withdrawals, vendor storefronts, KYC verification, and affiliate earnings on{' '}
            {TERMS_OF_SERVICE_META.marketplaceName}.
          </p>
          <div className="privacy-meta-line">
            <span>Effective {TERMS_OF_SERVICE_META.effectiveDate}</span>
            <span aria-hidden="true">·</span>
            <span>Last updated {TERMS_OF_SERVICE_META.lastUpdated}</span>
            <span aria-hidden="true">·</span>
            <span>Applies to buyers, vendors, affiliates &amp; property users</span>
          </div>
        </div>

        <div className="privacy-hero-actions">
          <button type="button" className="primary-btn" onClick={handleCopyTerms}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            <span>{copied ? 'Copied Full Terms' : 'Copy Terms Text'}</span>
          </button>
          <button type="button" className="secondary-btn" onClick={handlePrintTerms}>
            <Printer size={16} />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </header>

      <div className="privacy-layout">
        <aside className="privacy-toc-card" aria-label="Terms of service sections">
          <div className="privacy-toc-head">
            <FileText size={17} />
            <span>Contents</span>
          </div>
          <nav className="privacy-toc-nav">
            {TERMS_OF_SERVICE_SECTIONS.map((section) => (
              <a key={section.id} href={`#terms-${section.id}`} className="privacy-toc-link">
                <span className="privacy-toc-num tabular">{section.number}</span>
                <span>{section.title}</span>
              </a>
            ))}
          </nav>
          <div className="privacy-toc-contact">
            <b>Related Policy &amp; Help</b>
            <small>Review how personal and payment records are handled, or contact support.</small>
            <button type="button" className="secondary-btn privacy-support-btn" onClick={onOpenPrivacy}>
              Read Privacy Policy
            </button>
            <button type="button" className="secondary-btn privacy-support-btn" onClick={onOpenSupport}>
              Open Support Centre
            </button>
          </div>
        </aside>

        <article className="panel privacy-article">
          {TERMS_OF_SERVICE_SECTIONS.map((section, idx) => (
            <section
              key={section.id}
              id={`terms-${section.id}`}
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
                    const hasLeadIn = colonIndex > 0 && colonIndex < 46;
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

          <section className="privacy-contact-strip" aria-label="Official legal and support contact channels">
            <a className="privacy-contact-item" href={`mailto:${TERMS_OF_SERVICE_META.supportEmail}`}>
              <Mail size={16} />
              <div>
                <small>Marketplace Support &amp; Legal Email</small>
                <strong>{TERMS_OF_SERVICE_META.supportEmail}</strong>
              </div>
            </a>
            <a
              className="privacy-contact-item"
              href={TERMS_OF_SERVICE_META.supportWhatsappHref}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={16} />
              <div>
                <small>WhatsApp Support</small>
                <strong>{TERMS_OF_SERVICE_META.supportWhatsappDisplay}</strong>
              </div>
            </a>
          </section>
        </article>
      </div>
    </main>
  );
}
