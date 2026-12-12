export interface TermsSection {
  id: string;
  number: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export const TERMS_OF_SERVICE_META = {
  marketplaceName: 'Yakaji Digital Hub',
  effectiveDate: 'December 12, 2026',
  lastUpdated: 'December 12, 2026',
  supportEmail: 'yakajidigitalhub@gmail.com',
  supportWhatsappDisplay: '+234 904 249 7253',
  supportWhatsappHref: 'https://wa.me/2349042497253',
  canonicalPath: '/terms-of-service',
  acceptedPaths: ['/terms-of-service', '/terms', '/terms-and-conditions'] as const,
};

export function isTermsOfServicePath(pathname: string): boolean {
  const clean = (pathname || '/').replace(/\/+$/, '').toLowerCase() || '/';
  return (TERMS_OF_SERVICE_META.acceptedPaths as readonly string[]).includes(clean);
}

export const TERMS_OF_SERVICE_SECTIONS: TermsSection[] = [
  {
    id: 'acceptance',
    number: '01',
    title: 'Acceptance of Terms & Marketplace Role',
    paragraphs: [
      'Welcome to Yakaji Digital Hub ("we", "our", or "the Marketplace"). By creating an account, browsing listings, purchasing products, operating a vendor storefront, joining the Affiliate Programme, or posting property listings, you agree to be bound by these Terms of Service ("Terms") and our Privacy Policy.',
      'Yakaji Digital Hub provides a curated multi-vendor marketplace connecting buyers with independent verified vendors, digital creators, service providers, affiliate partners, and property listers. Unless a listing explicitly states Yakaji Digital Hub as the direct seller, independent vendors are solely responsible for their products, accuracy, pricing, fulfillment, and after-sales support.',
    ],
  },
  {
    id: 'accounts-eligibility',
    number: '02',
    title: 'Accounts, Eligibility & Security',
    paragraphs: [
      'To use full marketplace features—including checkout, wallet funding, digital downloads, vendor publishing, and affiliate commissions—you must register an account with accurate, truthful information:',
    ],
    bullets: [
      'Age & Legal Capacity: You must be at least 18 years old (or the age of legal majority in your jurisdiction) to buy, sell, withdraw funds, or enter binding commercial transactions.',
      'Account Responsibility: You are responsible for safeguarding your password, recovery emails, and any two-factor authentication (2FA) credentials associated with your account.',
      'Honest Representation: Impersonating another person, brand, or business, creating duplicate accounts to abuse promotions or caps, or submitting falsified identity/business documents is strictly prohibited and may result in immediate suspension.',
    ],
  },
  {
    id: 'pricing-and-payments',
    number: '03',
    title: 'Pricing, Checkout & Payment Methods',
    paragraphs: [
      'All product prices are displayed in Nigerian Naira (₦), with optional approximate USDT equivalents calculated using the active marketplace rate. Before completing payment, your itemized total and any applicable transaction fees are clearly shown:',
    ],
    bullets: [
      'Supported Checkout Options: You may pay using your Yakaji Naira Wallet, Paystack (Card, Bank Transfer, or USSD), direct Bank Transfer, or supported USDT cryptocurrency networks.',
      'Transparent Fees: Customer bank/transfer fees, the 1 USDT crypto wallet funding fee, and applicable withdrawal fees are disclosed before you confirm payment.',
      'Payment Confirmation: Instant digital downloads and order processing activate once payment is verified (automatically for Wallet and Paystack, or upon verification of bank transfer proof / blockchain transaction hash for manual and crypto payments).',
    ],
  },
  {
    id: 'digital-social-physical',
    number: '04',
    title: 'Digital Goods, Social Media Assets, Physical Items & Properties',
    paragraphs: [
      'Different listing categories carry specific delivery and handover rules that both buyers and sellers agree to respect:',
    ],
    bullets: [
      'Digital Products & Online Courses: Paid eBooks, software kits, templates, and course bundles grant a personal or commercial license as specified in the product listing. Sharing, reselling, or redistributing paid files without explicit license rights is prohibited.',
      'Social Media Accounts, Channels & Services: Sellers must accurately represent platform metrics, standing, monetization eligibility, and whether the original email (OG) is included. Private login credentials or transfer codes must NEVER be posted in public listings and must only be exchanged inside the secure Yakaji Order Chat after payment confirmation.',
      'Physical Products: Vendors must ship items matching the listed condition, options, and quantities within reasonable timelines and provide truthful delivery updates.',
      'Real Estate & Property Listings: Property listings are submitted by users and independent posters. Prospective buyers or tenants should independently inspect properties and verify legal title documents before committing outside funds.',
    ],
  },
  {
    id: 'refunds-disputes',
    number: '05',
    title: 'Refunds, Returns & Dispute Review',
    paragraphs: [
      'We aim to keep every purchase fair for both buyers and honest independent sellers:',
    ],
    bullets: [
      'Physical Delivery Claims: Report damaged, wrong, or materially misrepresented physical deliveries within 48 hours of receipt through Help & Support or Order Chat, keeping packaging and photo proof for review.',
      'Digital & Activated Services Policy: Because digital downloads, courses, licenses, and completed services cannot be returned once accessed, digital purchases are generally non-refundable unless delivery failed, the file is materially defective/corrupted, or applicable consumer law requires otherwise.',
      'Review & Settlement: Refunds are not automatic; Yakaji Support reviews evidence from both buyer and vendor. Approved refunds are credited back via the original payment method or Naira Wallet where practicable.',
    ],
  },
  {
    id: 'vendors-and-verification',
    number: '06',
    title: 'Vendor Storefronts, Plans & Shop Verification (KYC)',
    paragraphs: [
      'Independent sellers using the Vendor Portal agree to uphold marketplace quality, legal compliance, and fair fulfillment:',
    ],
    bullets: [
      'Listing Accuracy & Lawful Goods: Vendors confirm they own or hold valid rights to sell every product, image, video, and digital file they publish, and that listings contain no stolen, counterfeit, harmful, or illegal items.',
      'Storefront Tiers & Billing: Free Shops include core catalog limits, while optional Starter, Plus, Premium, and Pro Max verification plans unlock higher product limits, video uploads, cover banners, and Verified Shop badges on monthly or annual (10% discounted) billing cycles.',
      'KYC Review: Verified Shop badges require accurate legal business names, owner names, CAC registration documents, and valid National IDs. False documents lead to immediate rejection, forfeiture of verification fees, and possible account termination.',
      'Marketplace Commission: Completed sales are subject to the marketplace commission rate (default 8%, or custom owner-configured product rate), deducted transparently before vendor payout crediting.',
    ],
  },
  {
    id: 'wallets-and-withdrawals',
    number: '07',
    title: 'Wallets, Withdrawals & Crypto Rules',
    paragraphs: [
      'Yakaji Naira Wallets store marketplace funds for convenient purchases and eligible withdrawals. To protect platform liquidity and prevent fraud, all payouts follow published limits and fee schedules:',
    ],
    bullets: [
      'Vendor Withdrawals: Naira bank withdrawals carry a ₦1,000 processing fee; USDT crypto withdrawals carry a 2 USDT fee and a maximum limit of 10 USDT per request.',
      'Customer Withdrawals: Naira bank withdrawals carry a ₦500 fee and a maximum limit of ₦5,000 per request; USDT crypto withdrawals carry a 1 USDT fee and a maximum limit of 10 USDT per request.',
      'Accurate Payout Destinations: Users are solely responsible for verifying bank account numbers and cryptocurrency wallet addresses/networks (such as TRC-20, BEP-20, or ERC-20) before submitting a withdrawal. Blockchain transfers sent to an incorrect address or wrong network cannot be reversed.',
    ],
  },
  {
    id: 'affiliate-programme',
    number: '08',
    title: 'Affiliate Programme Terms',
    paragraphs: [
      'Approved affiliates may promote eligible marketplace listings using their unique referral links to earn vendor-set commissions (such as 5%–25%) on confirmed, non-refunded purchases.',
      'Commission eligibility requires genuine third-party buyer referrals. Self-purchases through your own link, misleading discount claims, spam, or cancelled/refunded orders do not qualify for payouts and may result in removal from the programme.',
    ],
  },
  {
    id: 'prohibited-conduct-ip',
    number: '09',
    title: 'Prohibited Conduct & Intellectual Property',
    paragraphs: [
      'To protect buyers, sellers, and platform infrastructure, you agree NOT to:',
    ],
    bullets: [
      'Circumvent checkout or escrow flows to evade marketplace fees, initiate abusive chargebacks after receiving digital goods, or manipulate reviews and ratings.',
      'Upload malware, executable payloads disguised as media, malicious SVG scripts, copyrighted materials without authorization, or explicit/illegal content.',
      'Scrape, reverse-engineer, disrupt, or attempt unauthorized access to marketplace APIs, protected KYC vaults, or other users’ private conversations.',
      'Content License: Sellers retain ownership of their original product photos, descriptions, and digital works while granting Yakaji Digital Hub a non-exclusive license to host, display, and promote those listings across the marketplace.',
    ],
  },
  {
    id: 'liability-and-contact',
    number: '10',
    title: 'Limitation of Liability, Governing Law & Contact',
    paragraphs: [
      'Yakaji Digital Hub provides its marketplace platform on an "as available" basis and exercises reasonable care in vetting storefronts and payment flows. To the fullest extent permitted by applicable law, Yakaji Digital Hub is not liable for indirect, incidental, or consequential losses, third-party payment network downtime, or independent vendor misrepresentations beyond facilitating review and applicable escrow refunds.',
      'These Terms are governed by the laws of the Federal Republic of Nigeria, without prejudice to mandatory consumer protections that apply in your jurisdiction. We may update these Terms periodically, and continued use after updates indicates acceptance.',
      'For questions, dispute reports, or legal notices, contact us via our official channels below:',
    ],
    bullets: [
      'Email: yakajidigitalhub@gmail.com',
      'WhatsApp & Support Line: +234 904 249 7253',
      'In-App Support: Help & Support Centre (/contact)',
    ],
  },
];

export function formatTermsOfServicePlainText(): string {
  const lines: string[] = [
    `${TERMS_OF_SERVICE_META.marketplaceName} — Terms of Service & Conditions`,
    `Effective Date: ${TERMS_OF_SERVICE_META.effectiveDate}`,
    `Last Updated: ${TERMS_OF_SERVICE_META.lastUpdated}`,
    '',
  ];

  for (const section of TERMS_OF_SERVICE_SECTIONS) {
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
