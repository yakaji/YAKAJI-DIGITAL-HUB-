export type PropertyListingType = 'sale' | 'rent' | 'short_let' | 'lease';
export type PropertyType = 'house' | 'apartment' | 'duplex' | 'land' | 'commercial' | 'office';
export type PropertyStatus = 'active' | 'sold' | 'rented' | 'archived';

export type PropertyRecord = {
  id: string;
  userId: string;
  ownerEmail: string;
  ownerName: string;
  title: string;
  description: string;
  listingType: PropertyListingType;
  propertyType: PropertyType;
  price: number;
  location: string;
  bedrooms: number;
  bathrooms: number;
  areaSqm: number;
  imageUrl: string;
  contactPhone: string;
  status: PropertyStatus;
  createdAt: string;
  updatedAt: string;
};

export type PropertyDraftInput = {
  title?: unknown;
  description?: unknown;
  listingType?: unknown;
  propertyType?: unknown;
  price?: unknown;
  location?: unknown;
  bedrooms?: unknown;
  bathrooms?: unknown;
  areaSqm?: unknown;
  imageUrl?: unknown;
  contactPhone?: unknown;
};

export type ValidatedPropertyPayload = {
  title: string;
  description: string;
  listingType: PropertyListingType;
  propertyType: PropertyType;
  price: number;
  location: string;
  bedrooms: number;
  bathrooms: number;
  areaSqm: number;
  imageUrl: string;
  contactPhone: string;
};

const LISTING_TYPES: ReadonlySet<PropertyListingType> = new Set([
  'sale',
  'rent',
  'short_let',
  'lease',
]);

const PROPERTY_TYPES: ReadonlySet<PropertyType> = new Set([
  'house',
  'apartment',
  'duplex',
  'land',
  'commercial',
  'office',
]);

const PROPERTY_STATUSES: ReadonlySet<PropertyStatus> = new Set([
  'active',
  'sold',
  'rented',
  'archived',
]);

export const LISTING_TYPE_LABELS: Record<PropertyListingType, string> = {
  sale: 'For Sale',
  rent: 'For Rent',
  short_let: 'Short Let',
  lease: 'Lease',
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  house: 'House',
  apartment: 'Apartment',
  duplex: 'Duplex',
  land: 'Land',
  commercial: 'Commercial',
  office: 'Office',
};

export function sanitizeSafeMediaUrl(rawUrl: unknown): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) {
    return { ok: true, url: '' };
  }
  if (trimmed.length > 1000) {
    return { ok: false, error: 'Image URL must be 1000 characters or fewer.' };
  }
  // Allow first-party uploaded storage URLs
  if (trimmed.startsWith('/_storage/')) {
    if (/[\s"'<>\\]/.test(trimmed)) {
      return { ok: false, error: 'Invalid image path.' };
    }
    return { ok: true, url: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, error: 'Image URL must start with https:// or http://.' };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, error: 'Please enter a valid https:// or http:// image URL.' };
  }
}

export function normalizeListingType(value: unknown): PropertyListingType {
  const normalized = String(value ?? 'sale').trim().toLowerCase() as PropertyListingType;
  return LISTING_TYPES.has(normalized) ? normalized : 'sale';
}

export function normalizePropertyType(value: unknown): PropertyType {
  const normalized = String(value ?? 'house').trim().toLowerCase() as PropertyType;
  return PROPERTY_TYPES.has(normalized) ? normalized : 'house';
}

export function normalizePropertyStatus(value: unknown): PropertyStatus {
  const normalized = String(value ?? 'active').trim().toLowerCase() as PropertyStatus;
  return PROPERTY_STATUSES.has(normalized) ? normalized : 'active';
}

export function validatePropertyInput(
  input: PropertyDraftInput
): { ok: true; value: ValidatedPropertyPayload } | { ok: false; error: string } {
  const title = String(input.title ?? '').trim().replace(/\s+/g, ' ');
  if (title.length < 3 || title.length > 160) {
    return { ok: false, error: 'Property title must be between 3 and 160 characters.' };
  }

  const description = String(input.description ?? '').trim();
  if (description.length < 10 || description.length > 4000) {
    return { ok: false, error: 'Property description must be between 10 and 4000 characters.' };
  }

  const location = String(input.location ?? '').trim().replace(/\s+/g, ' ');
  if (location.length < 2 || location.length > 200) {
    return { ok: false, error: 'Property location must be between 2 and 200 characters.' };
  }

  const rawListing = String(input.listingType ?? 'sale').trim().toLowerCase();
  if (!LISTING_TYPES.has(rawListing as PropertyListingType)) {
    return { ok: false, error: 'Select a valid listing type (sale, rent, short let, or lease).' };
  }
  const listingType = rawListing as PropertyListingType;

  const rawType = String(input.propertyType ?? 'house').trim().toLowerCase();
  if (!PROPERTY_TYPES.has(rawType as PropertyType)) {
    return { ok: false, error: 'Select a valid property type.' };
  }
  const propertyType = rawType as PropertyType;

  const priceNum = Number(input.price);
  if (!Number.isFinite(priceNum) || priceNum <= 0 || priceNum > 100_000_000_000) {
    return { ok: false, error: 'Enter a valid property price greater than 0.' };
  }

  const bedroomsRaw = input.bedrooms === undefined || input.bedrooms === '' ? 0 : Number(input.bedrooms);
  if (!Number.isInteger(bedroomsRaw) || bedroomsRaw < 0 || bedroomsRaw > 50) {
    return { ok: false, error: 'Bedrooms must be a whole number between 0 and 50.' };
  }

  const bathroomsRaw = input.bathrooms === undefined || input.bathrooms === '' ? 0 : Number(input.bathrooms);
  if (!Number.isInteger(bathroomsRaw) || bathroomsRaw < 0 || bathroomsRaw > 50) {
    return { ok: false, error: 'Bathrooms must be a whole number between 0 and 50.' };
  }

  const areaRaw = input.areaSqm === undefined || input.areaSqm === '' ? 0 : Number(input.areaSqm);
  if (!Number.isFinite(areaRaw) || areaRaw < 0 || areaRaw > 10_000_000) {
    return { ok: false, error: 'Size in sqm must be 0 or greater.' };
  }

  const imageCheck = sanitizeSafeMediaUrl(input.imageUrl);
  if (!imageCheck.ok) {
    return imageCheck;
  }

  const contactPhone = String(input.contactPhone ?? '').trim().slice(0, 30);

  return {
    ok: true,
    value: {
      title,
      description,
      listingType,
      propertyType,
      price: Math.round(priceNum * 100) / 100,
      location,
      bedrooms: bedroomsRaw,
      bathrooms: bathroomsRaw,
      areaSqm: Math.round(areaRaw * 100) / 100,
      imageUrl: imageCheck.url,
      contactPhone,
    },
  };
}

export function normalizeSupabasePropertyRow(row: Record<string, unknown>): PropertyRecord {
  const rawImage = String(row.image_url ?? row.imageUrl ?? '').trim();
  const safeImage = sanitizeSafeMediaUrl(rawImage);
  return {
    id: String(row.id || ''),
    userId: String(row.user_id ?? row.userId ?? ''),
    ownerEmail: String(row.owner_email ?? row.ownerEmail ?? ''),
    ownerName: String(row.owner_name ?? row.ownerName ?? 'Verified Member'),
    title: String(row.title ?? 'Untitled Property'),
    description: String(row.description ?? ''),
    listingType: normalizeListingType(row.listing_type ?? row.listingType),
    propertyType: normalizePropertyType(row.property_type ?? row.propertyType),
    price: Number(row.price ?? 0) || 0,
    location: String(row.location ?? ''),
    bedrooms: Math.max(0, Math.trunc(Number(row.bedrooms ?? 0) || 0)),
    bathrooms: Math.max(0, Math.trunc(Number(row.bathrooms ?? 0) || 0)),
    areaSqm: Math.max(0, Number(row.area_sqm ?? row.areaSqm ?? 0) || 0),
    imageUrl: safeImage.ok ? safeImage.url : '',
    contactPhone: String(row.contact_phone ?? row.contactPhone ?? ''),
    status: normalizePropertyStatus(row.status),
    createdAt: String(row.created_at ?? row.createdAt ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? row.updatedAt ?? row.created_at ?? row.createdAt ?? new Date().toISOString()),
  };
}

export function canUserManageProperty(
  property: Pick<PropertyRecord, 'userId'>,
  supabaseAuthId?: string | null
): boolean {
  const owner = String(property.userId || '').trim();
  const actor = String(supabaseAuthId || '').trim();
  return Boolean(owner && actor && owner === actor);
}

export function formatPropertySpecsLine(property: Pick<PropertyRecord, 'propertyType' | 'bedrooms' | 'bathrooms' | 'areaSqm'>): string {
  const parts: string[] = [PROPERTY_TYPE_LABELS[property.propertyType] || 'Property'];
  if (property.bedrooms > 0) parts.push(`${property.bedrooms} bed`);
  if (property.bathrooms > 0) parts.push(`${property.bathrooms} bath`);
  if (property.areaSqm > 0) parts.push(`${Math.round(property.areaSqm)} sqm`);
  return parts.join(' · ');
}

export function filterProperties(
  properties: PropertyRecord[],
  opts: {
    listingType?: 'all' | PropertyListingType;
    search?: string;
    likedOnly?: boolean;
    likedIds?: string[];
  }
): PropertyRecord[] {
  const listingFilter = opts.listingType || 'all';
  const q = String(opts.search || '').trim().toLowerCase();
  const likedSet = new Set((opts.likedIds || []).map(String));

  return properties.filter((item) => {
    if (listingFilter !== 'all' && item.listingType !== listingFilter) return false;
    if (opts.likedOnly && !likedSet.has(item.id)) return false;
    if (q) {
      const haystack = `${item.title} ${item.location} ${item.description} ${item.propertyType} ${item.ownerName}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}
