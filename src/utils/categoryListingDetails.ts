export type CategorySpecFieldType = 'text' | 'select' | 'textarea';

export interface CategorySpecFieldDef {
  key: string;
  label: string;
  placeholder: string;
  type: CategorySpecFieldType;
  options?: string[];
  maxLength?: number;
}

export interface CategorySpecSchema {
  category: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  fields: CategorySpecFieldDef[];
}

export type CategorySpecsRecord = Record<string, string>;

const CATEGORY_SCHEMAS: Record<string, CategorySpecSchema> = {
  Electronics: {
    category: 'Electronics',
    eyebrow: 'ELECTRONICS & GADGET SPECIFICATIONS',
    title: 'Hardware condition, brand & technical specs',
    subtitle: 'Give buyers clear condition, model, memory/power specs, warranty, and box contents before checkout.',
    fields: [
      {
        key: 'condition',
        label: 'Condition',
        placeholder: 'Select item condition',
        type: 'select',
        options: ['Brand New (Sealed)', 'Open Box', 'Seller Refurbished', 'UK / Foreign Used', 'Used — Like New', 'Used — Good'],
      },
      {
        key: 'brandModel',
        label: 'Brand & model',
        placeholder: 'e.g. Apple iPhone 15 Pro / HP EliteBook 840 G8',
        type: 'text',
        maxLength: 100,
      },
      {
        key: 'keySpecs',
        label: 'Key technical specs',
        placeholder: 'e.g. 256GB SSD, 16GB RAM, Core i7, 5000mAh battery',
        type: 'text',
        maxLength: 160,
      },
      {
        key: 'warranty',
        label: 'Warranty / testing window',
        placeholder: 'e.g. 6-month seller warranty / 7-day inspect',
        type: 'text',
        maxLength: 100,
      },
      {
        key: 'boxContents',
        label: 'What is included in the package',
        placeholder: 'e.g. Device, original fast charger, Type-C cable, box & receipt',
        type: 'textarea',
        maxLength: 260,
      },
    ],
  },
  Fashion: {
    category: 'Fashion',
    eyebrow: 'FASHION & APPAREL DETAILS',
    title: 'Sizing, material & style details',
    subtitle: 'Help shoppers pick the right fit, fabric quality, and condition on the first try.',
    fields: [
      {
        key: 'department',
        label: 'Gender / fit',
        placeholder: 'Select department',
        type: 'select',
        options: ['Unisex', 'Women', 'Men', 'Kids & Teens', 'Oversized / Relaxed Fit', 'Slim / Tailored Fit'],
      },
      {
        key: 'sizesAvailable',
        label: 'Available sizes',
        placeholder: 'e.g. S, M, L, XL or EU 40–45',
        type: 'text',
        maxLength: 100,
      },
      {
        key: 'material',
        label: 'Material / fabric',
        placeholder: 'e.g. 100% Combed Cotton, Genuine Leather, Ankara Silk',
        type: 'text',
        maxLength: 100,
      },
      {
        key: 'brandStyle',
        label: 'Brand / design style',
        placeholder: 'e.g. Bespoke Casual / Streetwear / Luxury Formal',
        type: 'text',
        maxLength: 100,
      },
      {
        key: 'condition',
        label: 'Item condition & care',
        placeholder: 'e.g. Brand New with Tags · Machine wash cold / Dry clean',
        type: 'text',
        maxLength: 140,
      },
    ],
  },
  'Beauty & Personal Care': {
    category: 'Beauty & Personal Care',
    eyebrow: 'BEAUTY & SKINCARE DETAILS',
    title: 'Skin/hair suitability, volume & authenticity',
    subtitle: 'Build buyer confidence with clear volume, key ingredients, expiry window, and seal authenticity.',
    fields: [
      {
        key: 'targetType',
        label: 'Skin / hair suitability',
        placeholder: 'Select suitability',
        type: 'select',
        options: ['All Skin Types', 'Oily / Acne-Prone Skin', 'Dry / Sensitive Skin', 'Combination Skin', 'All Hair Types', 'Natural / Curly Hair'],
      },
      {
        key: 'volumeWeight',
        label: 'Net volume / weight',
        placeholder: 'e.g. 100ml / 250g / 3-Piece Set',
        type: 'text',
        maxLength: 80,
      },
      {
        key: 'keyIngredients',
        label: 'Key active ingredients',
        placeholder: 'e.g. Vitamin C 15%, Niacinamide, Shea Butter, Hyaluronic Acid',
        type: 'text',
        maxLength: 160,
      },
      {
        key: 'authenticity',
        label: 'Authenticity & certification',
        placeholder: 'e.g. 100% Original Sealed · NAFDAC Registered',
        type: 'text',
        maxLength: 100,
      },
      {
        key: 'shelfLife',
        label: 'Batch / expiry / usage note',
        placeholder: 'e.g. Expires Dec 2028 · Apply morning & evening after cleansing',
        type: 'textarea',
        maxLength: 240,
      },
    ],
  },
  'Home & Living': {
    category: 'Home & Living',
    eyebrow: 'HOME & LIVING SPECIFICATIONS',
    title: 'Dimensions, finish & installation info',
    subtitle: 'Specify where the item fits best, exact measurements, finish, and power or assembly notes.',
    fields: [
      {
        key: 'roomUse',
        label: 'Recommended room / use',
        placeholder: 'Select room or setting',
        type: 'select',
        options: ['Living Room', 'Bedroom', 'Kitchen & Dining', 'Home Office / Workspace', 'Bathroom', 'Outdoor / Garden', 'Multi-Purpose'],
      },
      {
        key: 'dimensions',
        label: 'Dimensions / capacity',
        placeholder: 'e.g. 120cm × 60cm × 75cm or 4.5 Litres',
        type: 'text',
        maxLength: 100,
      },
      {
        key: 'materialFinish',
        label: 'Material & finish',
        placeholder: 'e.g. Solid Teak Wood & Matte Steel, Tempered Glass',
        type: 'text',
        maxLength: 120,
      },
      {
        key: 'assemblyPower',
        label: 'Assembly / voltage requirement',
        placeholder: 'e.g. Ready to use / Flat-pack (tools included) / 220V NG Plug',
        type: 'text',
        maxLength: 120,
      },
      {
        key: 'warrantyCare',
        label: 'Warranty & care guide',
        placeholder: 'e.g. 12-month frame warranty · Wipe with damp microfiber cloth',
        type: 'textarea',
        maxLength: 240,
      },
    ],
  },
  'Food & Groceries': {
    category: 'Food & Groceries',
    eyebrow: 'FOOD & GROCERY DETAILS',
    title: 'Weight, freshness & dietary information',
    subtitle: 'Tell buyers the exact pack weight, storage condition, shelf window, and dietary certifications.',
    fields: [
      {
        key: 'packSize',
        label: 'Pack weight / quantity',
        placeholder: 'e.g. 1kg Zip Pouch / 12 Bottles × 500ml',
        type: 'text',
        maxLength: 90,
      },
      {
        key: 'storageType',
        label: 'Storage / preparation type',
        placeholder: 'Select storage type',
        type: 'select',
        options: ['Dry Pantry / Sealed', 'Fresh Daily Prep', 'Chilled / Refrigerated', 'Frozen Pack', 'Ready to Eat / Heat'],
      },
      {
        key: 'shelfWindow',
        label: 'Freshness / best-before window',
        placeholder: 'e.g. Harvested weekly · Best before 6 months sealed',
        type: 'text',
        maxLength: 120,
      },
      {
        key: 'dietaryCert',
        label: 'Dietary / quality certification',
        placeholder: 'e.g. NAFDAC Approved, 100% Organic, Halal, Sugar-Free',
        type: 'text',
        maxLength: 120,
      },
      {
        key: 'packagingDelivery',
        label: 'Packaging & dispatch notes',
        placeholder: 'e.g. Vacuum-sealed food-grade pouch · Same-day dispatch in Lagos',
        type: 'textarea',
        maxLength: 240,
      },
    ],
  },
  'Digital Services': {
    category: 'Digital Services',
    eyebrow: 'DIGITAL SERVICE SCOPE & SLA',
    title: 'Deliverables, turnaround & revisions',
    subtitle: 'Set clear client expectations for delivery speed, revisions included, and what you need to start.',
    fields: [
      {
        key: 'serviceType',
        label: 'Service specialty',
        placeholder: 'Select service type',
        type: 'select',
        options: [
          'Graphic Design & Branding',
          'Web / Mobile App Development',
          'Social Media Management & Ads',
          'Video Editing & Motion Graphics',
          'Copywriting & Content Strategy',
          'Business Setup / CAC / Docs',
          'Tech Support & Automation',
          'Other Professional Service',
        ],
      },
      {
        key: 'turnaround',
        label: 'Delivery turnaround',
        placeholder: 'e.g. 24–48 Hours / 3–5 Business Days',
        type: 'text',
        maxLength: 80,
      },
      {
        key: 'revisions',
        label: 'Revisions included',
        placeholder: 'Select revisions',
        type: 'select',
        options: ['1 Revision', '2 Revisions', '3 Revisions', 'Unlimited Revisions', 'Milestone Review Only'],
      },
      {
        key: 'buyerRequirements',
        label: 'What buyer must provide',
        placeholder: 'e.g. Business name, brand colors, target audience, or reference links',
        type: 'text',
        maxLength: 160,
      },
      {
        key: 'scopeSummary',
        label: 'Exact deliverables summary',
        placeholder: 'e.g. 3 logo concepts, source vector files (AI/SVG), brand guide PDF',
        type: 'textarea',
        maxLength: 280,
      },
    ],
  },
  'Digital Products': {
    category: 'Digital Products',
    eyebrow: 'DIGITAL PRODUCT SPECIFICATIONS',
    title: 'Format, compatibility & usage license',
    subtitle: 'Clarify file format, software compatibility, license rights, and language for instant downloads.',
    fields: [
      {
        key: 'formatEdition',
        label: 'Format / edition',
        placeholder: 'e.g. Interactive PDF + EPUB / Notion Template / SaaS Kit',
        type: 'text',
        maxLength: 100,
      },
      {
        key: 'licenseType',
        label: 'License rights',
        placeholder: 'Select license type',
        type: 'select',
        options: ['Personal Use Only', 'Commercial Client Use', 'Extended / Agency License', 'PLR / Resell Rights Included'],
      },
      {
        key: 'compatibility',
        label: 'Compatibility / tools needed',
        placeholder: 'e.g. Any Phone or PC PDF Reader / Figma / Canva Free / Excel',
        type: 'text',
        maxLength: 120,
      },
      {
        key: 'language',
        label: 'Language',
        placeholder: 'e.g. English',
        type: 'text',
        maxLength: 60,
      },
      {
        key: 'highlights',
        label: 'Key product highlights',
        placeholder: 'e.g. 140 illustrated pages, printable worksheets, lifetime free updates',
        type: 'textarea',
        maxLength: 260,
      },
    ],
  },
  'Digital Courses': {
    category: 'Digital Courses',
    eyebrow: 'COURSE CURRICULUM & ACCESS DETAILS',
    title: 'Skill level, duration & student support',
    subtitle: 'Highlight the course difficulty, total hours/lessons, access duration, and community/certificate perks.',
    fields: [
      {
        key: 'skillLevel',
        label: 'Skill level',
        placeholder: 'Select skill level',
        type: 'select',
        options: ['All Levels', 'Beginner Friendly', 'Intermediate', 'Advanced'],
      },
      {
        key: 'durationModules',
        label: 'Total duration / modules',
        placeholder: 'e.g. 8 Modules · 14 Hours HD Video + Workbooks',
        type: 'text',
        maxLength: 100,
      },
      {
        key: 'accessDuration',
        label: 'Access model',
        placeholder: 'Select access model',
        type: 'select',
        options: ['Lifetime Self-Paced Access', '12-Month Full Access', 'Live Cohort + Replays', 'Downloadable Forever'],
      },
      {
        key: 'supportPerks',
        label: 'Certificate & mentor support',
        placeholder: 'e.g. Completion Certificate + Private Telegram Mentorship',
        type: 'text',
        maxLength: 120,
      },
      {
        key: 'prerequisites',
        label: 'Tools & prerequisites',
        placeholder: 'e.g. Smartphone or laptop required; zero prior coding experience needed',
        type: 'textarea',
        maxLength: 260,
      },
    ],
  },
  Other: {
    category: 'Other',
    eyebrow: 'PRODUCT SPECIFICATIONS',
    title: 'Additional product highlights',
    subtitle: 'Add helpful item specifics so customers know exactly what they are ordering.',
    fields: [
      {
        key: 'itemType',
        label: 'Item type / classification',
        placeholder: 'e.g. Collectible / Spare Part / Custom Bundle',
        type: 'text',
        maxLength: 90,
      },
      {
        key: 'conditionFormat',
        label: 'Condition / format',
        placeholder: 'e.g. Brand New / Handmade / Physical + Digital',
        type: 'text',
        maxLength: 90,
      },
      {
        key: 'keySpecs',
        label: 'Key features or dimensions',
        placeholder: 'e.g. Color, size, compatibility, or model reference',
        type: 'text',
        maxLength: 140,
      },
      {
        key: 'notes',
        label: 'Care, packaging or guarantee note',
        placeholder: 'e.g. Protective bubble-wrap packaging, ships within 24 hours',
        type: 'textarea',
        maxLength: 240,
      },
    ],
  },
};

function cleanSpecString(value: unknown, maxLength: number): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function getCategorySpecSchema(category: string): CategorySpecSchema | null {
  const clean = String(category || '').trim();
  if (!clean || clean.toLowerCase() === 'social media') {
    return null;
  }
  const exact = CATEGORY_SCHEMAS[clean];
  if (exact) return exact;
  const matchedKey = Object.keys(CATEGORY_SCHEMAS).find(
    (key) => key.toLowerCase() === clean.toLowerCase()
  );
  return matchedKey ? CATEGORY_SCHEMAS[matchedKey] : CATEGORY_SCHEMAS.Other;
}

export function sanitizeCategorySpecs(
  category: string,
  raw: unknown
): CategorySpecsRecord {
  const schema = getCategorySpecSchema(category);
  if (!schema || !raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  const cleaned: CategorySpecsRecord = {};
  for (const field of schema.fields) {
    const val = cleanSpecString(obj[field.key], field.maxLength || 160);
    if (!val) continue;
    if (field.type === 'select' && field.options?.length) {
      const matched = field.options.find((opt) => opt.toLowerCase() === val.toLowerCase());
      cleaned[field.key] = matched || val;
    } else {
      cleaned[field.key] = val;
    }
  }
  return cleaned;
}

export function formatCategorySpecEntries(
  category: string,
  raw: unknown
): Array<{ key: string; label: string; value: string }> {
  const schema = getCategorySpecSchema(category);
  if (!schema) return [];
  const sanitized = sanitizeCategorySpecs(category, raw);
  return schema.fields
    .filter((field) => Boolean(sanitized[field.key]))
    .map((field) => ({
      key: field.key,
      label: field.label,
      value: sanitized[field.key],
    }));
}

export function summarizeCategorySpecsLine(
  category: string,
  raw: unknown,
  maxItems = 3
): string {
  const entries = formatCategorySpecEntries(category, raw);
  if (!entries.length) return '';
  return entries
    .slice(0, Math.max(1, maxItems))
    .map((entry) => (entry.value.length > 36 ? `${entry.value.slice(0, 33).trim()}...` : entry.value))
    .join(' · ');
}
