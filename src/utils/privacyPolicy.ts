export interface PrivacyPolicySection {
  id: string;
  number: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export const PRIVACY_POLICY_META = {
  marketplaceName: 'Yakaji Digital Hub',
  effectiveDate: 'December 12, 2026',
  lastUpdated: 'December 12, 2026',
  supportEmail: 'yakajidigitalhub@gmail.com',
  supportWhatsappDisplay: '+234 904 249 7253',
  supportWhatsappHref: 'https://wa.me/2349042497253',
  canonicalPath: '/privacy-policy',
  acceptedPaths: ['/privacy-policy', '/privacy'] as const,
};

export function isPrivacyPolicyPath(pathname: string): boolean {
  const clean = (pathname || '/').replace(/\/+$/, '').toLowerCase() || '/';
  return (PRIVACY_POLICY_META.acceptedPaths as readonly string[]).includes(clean);
}

export const PRIVACY_POLICY_SECTIONS: PrivacyPolicySection[] = [
  {
    id: 'overview',
    number: '01',
    title: 'Overview & Scope',
    paragraphs: [
      'Yakaji Digital Hub ("we", "our", or "the Marketplace") respects your privacy and is committed to protecting the personal, commercial, and financial information you share when you browse, shop, sell, refer buyers, or list properties on our platform.',
      'This Privacy Policy explains what information we collect, why we collect it, how payments and verification documents are handled, who receives your information, and the choices and rights available to you across our web and mobile experiences.',
    ],
  },
  {
    id: 'information-we-collect',
    number: '02',
    title: 'Information We Collect',
    paragraphs: [
      'We collect only the information reasonably required to operate a secure multi-vendor marketplace for digital products, online courses, social media assets, digital services, physical goods, and property listings:',
    ],
    bullets: [
      'Account & Profile Details: Full name, email address, phone number, default delivery address, optional profile photo, and account role preferences when you sign up or sign in (including via Google Sign-In).',
      'Orders & Delivery Information: Product selections, order numbers, recipient contact details, delivery addresses, digital download logs, and direct buyer–vendor order chat messages.',
      'Wallet, Payment & Payout Records: Naira wallet balances and transaction history, Paystack payment references and status confirmations, bank transfer proofs, withdrawal bank account details (bank name, account number, account name), and USDT cryptocurrency wallet addresses, network selections, and transaction hashes.',
      'Vendor & Shop Verification (KYC) Data: Storefront branding, business contact numbers, legal business name, shop owner full legal name, Corporate Affairs Commission (CAC) registration documents, and National Identification documents submitted during shop verification.',
      'Affiliate & Property Submissions: Affiliate registration details, social handles, promotion channels, referral attribution codes, commission payouts, and property listing specifications or inspection contacts.',
      'Support & Product Feedback: Live support chats (AI Assistant and human support agents), contact form messages, and public product reviews or ratings.',
      'Device & Browser Storage Data: Strictly necessary authentication session cookies and local browser storage items (such as your shopping cart, saved wishlist items, dismissed marketplace announcements, and fast-load catalog cache).',
    ],
  },
  {
    id: 'how-we-use-data',
    number: '03',
    title: 'How We Use Your Information',
    paragraphs: [
      'We process personal and transactional data strictly to deliver reliable marketplace services and keep buyers, vendors, and affiliates safe:',
    ],
    bullets: [
      'Process purchases, unlock paid digital downloads and courses immediately, and coordinate physical deliveries or service handovers.',
      'Verify Paystack, bank transfer, and USDT cryptocurrency transactions, settle vendor earnings, process affiliate commissions, and execute Naira or crypto withdrawals.',
      'Review vendor identity and business registration documents to issue Verified Shop badges and prevent marketplace fraud or impersonation.',
      'Deliver real-time order updates, wallet alerts, verification updates, and customer support responses inside the app and by email.',
      'Enforce marketplace rules, investigate disputes or chargebacks, maintain audit backups, and comply with applicable financial and legal obligations.',
    ],
  },
  {
    id: 'payments-and-third-parties',
    number: '04',
    title: 'Payments & Third-Party Service Providers',
    paragraphs: [
      'Yakaji Digital Hub does not sell or rent your personal information to data brokers or third-party advertisers. We share limited data only with trusted infrastructure and payment providers necessary to run the marketplace:',
    ],
    bullets: [
      'Paystack: Card, bank transfer, and USSD checkouts, wallet funding, affiliate registration, and shop verification payments are processed directly by Paystack. Yakaji Digital Hub never stores your card number, CVV, or card PIN.',
      'Cryptocurrency Networks: When you pay or withdraw using USDT, the destination address, selected network (such as TRC-20, BEP-20, or ERC-20), and transaction hash you submit are recorded for settlement and verification. Note that public blockchain ledgers are inherently public and immutable.',
      'Cloud Authentication, Database & Email Infrastructure: Account authentication, encrypted session management, cloud storage, and transactional order or security emails rely on dedicated cloud services (such as Supabase, Firebase, and SendGrid) bound to handle data solely for operating our service.',
      'Independent Vendors & Property Posters: When you place an order or inquire about a property, the relevant vendor receives only the contact, option, and delivery details needed to fulfill your order or coordinate handover.',
    ],
  },
  {
    id: 'security-safeguards',
    number: '05',
    title: 'Data Security & Access Controls',
    paragraphs: [
      'We apply layered technical and organizational safeguards to protect accounts, payouts, and sensitive uploads:',
    ],
    bullets: [
      'Encrypted & Protected Sessions: Passwords are stored using cryptographic hashing, administrative sessions support two-factor authentication, and browser session tokens use HttpOnly and SameSite protections.',
      'Private Vault Isolation: Sensitive vendor KYC documents (CAC certificates and National IDs) and paid digital deliverables are stored in protected private directories blocked from public media endpoints and served only to authorized owners, buyers, or administrators.',
      'Upload & Webhook Verification: Uploaded photos, videos, and verification files are inspected by file signature and size before storage, and Paystack payment webhooks are verified using HMAC-SHA512 cryptographic signatures.',
    ],
  },
  {
    id: 'public-vs-private',
    number: '06',
    title: 'What Is Public vs. Private',
    paragraphs: [
      'Publicly visible marketplace profiles are limited to approved storefronts and listings: vendor shop names, shop descriptions, public contact/WhatsApp numbers provided for buyer inquiries, verified tier badges, product listings, and customer product reviews.',
      'Private records—including your personal email (unless displayed on your vendor storefront), delivery address, wallet balance, withdrawal bank details, private support chats, order chat messages, and vendor KYC identity documents—remain confidential and restricted to authorized parties.',
    ],
  },
  {
    id: 'retention-and-rights',
    number: '07',
    title: 'Data Retention & Your Privacy Rights',
    paragraphs: [
      'We retain your account profile for as long as your account remains active. Financial, wallet, order, and verification records may be retained as needed for dispute resolution, tax accounting, anti-fraud auditing, and legal compliance.',
      'Depending on applicable data protection laws (including the Nigeria Data Protection Act and international privacy standards), you have the right to:',
    ],
    bullets: [
      'Access & Update: View and update your profile name, phone number, delivery address, and avatar directly from My Account.',
      'Deletion Requests: Request deletion or closure of your marketplace account and personal data (subject to completion of pending orders, escrow settlements, or mandatory financial recordkeeping) by contacting support.',
      'Local Browser Controls: Clear saved cart items, wishlist preferences, or session cookies at any time through your browser settings or by signing out.',
      'Communication & Support Choices: Contact our team regarding email notifications, order records, or privacy inquiries at any time.',
    ],
  },
  {
    id: 'childrens-privacy',
    number: '08',
    title: "Children's Privacy",
    paragraphs: [
      'Yakaji Digital Hub is intended for individuals who are at least 18 years old or have the legal capacity and parental/guardian consent required to enter into commercial transactions in their jurisdiction. We do not knowingly collect personal data from children under 13 (or the minimum digital consent age applicable locally). If you believe a child has submitted personal data without consent, please contact us so we can promptly remove it.',
    ],
  },
  {
    id: 'changes-and-contact',
    number: '09',
    title: 'Policy Updates & Contact Us',
    paragraphs: [
      'We may update this Privacy Policy periodically as we add new marketplace categories, payment networks, or regulatory safeguards. Whenever material updates are made, we will update the "Last Updated" date at the top of this page.',
      'If you have questions about this Privacy Policy, wish to exercise a data access or deletion request, or need to report a privacy concern, please reach our Privacy & Support Team through any of the official channels below:',
    ],
    bullets: [
      'Email: yakajidigitalhub@gmail.com',
      'WhatsApp & Support Line: +234 904 249 7253',
      'In-App Support: Help & Support Centre (/contact)',
    ],
  },
];

export function formatPrivacyPolicyPlainText(): string {
  const lines: string[] = [
    `${PRIVACY_POLICY_META.marketplaceName} — Privacy Policy`,
    `Effective Date: ${PRIVACY_POLICY_META.effectiveDate}`,
    `Last Updated: ${PRIVACY_POLICY_META.lastUpdated}`,
    '',
  ];

  for (const section of PRIVACY_POLICY_SECTIONS) {
    lines.push(`${section.number}. ${section.title}`);
    for (const p of section.paragraphs) {
      lines.push(p);
    }
    if (section.bullets?.length) {
      for (const b of section.bullets) {
        lines.push(`- ${b}`);
      }
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
