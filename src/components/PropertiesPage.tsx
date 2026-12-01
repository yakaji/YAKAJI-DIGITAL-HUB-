import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Building2,
  Heart,
  ImagePlus,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  LISTING_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
  canUserManageProperty,
  filterProperties,
  formatPropertySpecsLine,
  type PropertyListingType,
  type PropertyRecord,
  type PropertyType,
} from '../utils/properties';

type PropertiesPageProps = {
  properties: PropertyRecord[];
  likedPropertyIds: string[];
  loading: boolean;
  userSignedIn: boolean;
  supabaseAuthId?: string;
  busyPropertyId?: string;
  onNavigateHome: () => void;
  onOpenProfile: () => void;
  onRequireAuth: (message: string) => void;
  onToggleLike: (property: PropertyRecord) => Promise<void>;
  onCreateProperty: (payload: {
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
  }) => Promise<boolean>;
  onDeleteProperty: (property: PropertyRecord) => Promise<void>;
  onUploadImage: (file: File) => Promise<string>;
  initialShowCreate?: boolean;
  onConsumeInitialShowCreate?: () => void;
};

const EMPTY_DRAFT = {
  title: '',
  description: '',
  listingType: 'sale' as PropertyListingType,
  propertyType: 'house' as PropertyType,
  price: '',
  location: '',
  bedrooms: '3',
  bathrooms: '3',
  areaSqm: '',
  imageUrl: '',
  contactPhone: '',
};

function formatNaira(amount: number): string {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`;
}

export function PropertiesPage({
  properties,
  likedPropertyIds,
  loading,
  userSignedIn,
  supabaseAuthId,
  busyPropertyId,
  onNavigateHome,
  onOpenProfile,
  onRequireAuth,
  onToggleLike,
  onCreateProperty,
  onDeleteProperty,
  onUploadImage,
  initialShowCreate,
  onConsumeInitialShowCreate,
}: PropertiesPageProps) {
  const [listingFilter, setListingFilter] = useState<'all' | PropertyListingType>('all');
  const [search, setSearch] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [formError, setFormError] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [activeProperty, setActiveProperty] = useState<PropertyRecord | null>(null);

  useEffect(() => {
    if (initialShowCreate && userSignedIn && supabaseAuthId) {
      setFormError('');
      setShowCreateForm(true);
      onConsumeInitialShowCreate?.();
    }
  }, [initialShowCreate, userSignedIn, supabaseAuthId, onConsumeInitialShowCreate]);

  const likedSet = useMemo(() => new Set(likedPropertyIds), [likedPropertyIds]);

  const filtered = useMemo(
    () =>
      filterProperties(properties, {
        listingType: listingFilter,
        search,
      }),
    [properties, listingFilter, search]
  );

  function handleOpenCreateForm() {
    if (!userSignedIn || !supabaseAuthId) {
      onRequireAuth('Sign in with your Supabase account to list a property.');
      return;
    }
    setFormError('');
    setShowCreateForm((prev) => !prev);
  }

  async function handleImagePicked(file: File | null) {
    if (!file) return;
    setFormError('');
    setUploadingImage(true);
    try {
      const uploadedUrl = await onUploadImage(file);
      setDraft((curr) => ({ ...curr, imageUrl: uploadedUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not upload property image.');
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!userSignedIn || !supabaseAuthId) {
      onRequireAuth('Sign in with your Supabase account to list a property.');
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      const ok = await onCreateProperty({
        title: draft.title,
        description: draft.description,
        listingType: draft.listingType,
        propertyType: draft.propertyType,
        price: Number(draft.price),
        location: draft.location,
        bedrooms: Number(draft.bedrooms || 0),
        bathrooms: Number(draft.bathrooms || 0),
        areaSqm: Number(draft.areaSqm || 0),
        imageUrl: draft.imageUrl,
        contactPhone: draft.contactPhone,
      });
      if (ok) {
        setDraft(EMPTY_DRAFT);
        setShowCreateForm(false);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save property listing.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="ydh-container prop-page">
      <button type="button" className="back-link" onClick={onNavigateHome}>
        <ArrowLeft size={16} /> Back to marketplace
      </button>

      <header className="prop-hero-bar">
        <div>
          <span className="eyebrow">REAL ESTATE &amp; LISTINGS</span>
          <h1>Properties Directory</h1>
          <p>
            Browse verified houses, apartments, duplexes, land, and commercial spaces. Sign in with your account to like properties or publish your own listing.
          </p>
        </div>
        <div className="prop-hero-actions">
          {userSignedIn && (
            <button type="button" className="secondary-btn" onClick={onOpenProfile}>
              <Heart size={15} /> Saved &amp; Listed ({likedPropertyIds.length})
            </button>
          )}
          <button type="button" className="primary-btn" onClick={handleOpenCreateForm}>
            <Plus size={16} /> {showCreateForm ? 'Hide Listing Form' : 'List a Property'}
          </button>
        </div>
      </header>

      {showCreateForm && userSignedIn && (
        <section className="prop-create-panel" aria-label="List a new property">
          <div className="prop-create-head">
            <div>
              <h2>List a New Property</h2>
              <p>Published listings are stored in Supabase and linked directly to your account.</p>
            </div>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setShowCreateForm(false)}
            >
              <X size={15} /> Cancel
            </button>
          </div>

          {formError && <div className="auth-alert auth-alert-error">{formError}</div>}

          <form className="prop-create-form" onSubmit={handleSubmit}>
            <label className="prop-field-wide">
              Property title *
              <input
                required
                minLength={3}
                maxLength={160}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="e.g. 4-Bedroom Semi-Detached Duplex in Lekki Phase 1"
              />
            </label>

            <label>
              Listing type *
              <select
                value={draft.listingType}
                onChange={(e) => setDraft({ ...draft, listingType: e.target.value as PropertyListingType })}
              >
                {Object.entries(LISTING_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Property type *
              <select
                value={draft.propertyType}
                onChange={(e) => setDraft({ ...draft, propertyType: e.target.value as PropertyType })}
              >
                {Object.entries(PROPERTY_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Price (NGN) *
              <input
                required
                type="number"
                min={1}
                step="any"
                value={draft.price}
                onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                placeholder="e.g. 65000000"
              />
            </label>

            <label>
              Location / City *
              <input
                required
                minLength={2}
                maxLength={200}
                value={draft.location}
                onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                placeholder="e.g. Wuse II, Abuja"
              />
            </label>

            <label>
              Bedrooms
              <input
                type="number"
                min={0}
                max={50}
                value={draft.bedrooms}
                onChange={(e) => setDraft({ ...draft, bedrooms: e.target.value })}
              />
            </label>

            <label>
              Bathrooms
              <input
                type="number"
                min={0}
                max={50}
                value={draft.bathrooms}
                onChange={(e) => setDraft({ ...draft, bathrooms: e.target.value })}
              />
            </label>

            <label>
              Area (sqm)
              <input
                type="number"
                min={0}
                step="any"
                value={draft.areaSqm}
                onChange={(e) => setDraft({ ...draft, areaSqm: e.target.value })}
                placeholder="Optional e.g. 450"
              />
            </label>

            <label>
              Contact phone
              <input
                type="tel"
                maxLength={30}
                value={draft.contactPhone}
                onChange={(e) => setDraft({ ...draft, contactPhone: e.target.value })}
                placeholder="+234 800 000 0000"
              />
            </label>

            <label className="prop-field-wide">
              Property photo URL (optional — or upload an image below)
              <div className="prop-image-input-row">
                <input
                  type="text"
                  value={draft.imageUrl}
                  onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
                  placeholder="https://example.com/property-photo.jpg"
                />
                <label className="secondary-btn prop-upload-btn">
                  <ImagePlus size={15} />
                  <span>{uploadingImage ? 'Uploading...' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    disabled={uploadingImage}
                    onChange={(e) => void handleImagePicked(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            </label>

            <label className="prop-field-wide">
              Description *
              <textarea
                required
                minLength={10}
                maxLength={4000}
                rows={3}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="Describe key features, neighborhood access, title documents, and viewing availability..."
              />
            </label>

            <div className="prop-form-footer prop-field-wide">
              <button type="submit" className="primary-btn" disabled={submitting || uploadingImage}>
                {submitting ? 'Publishing Property...' : 'Publish Property Listing'}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="prop-filter-bar">
        <div className="category-list" role="tablist" aria-label="Filter properties by listing type">
          <button
            type="button"
            className={listingFilter === 'all' ? 'selected' : ''}
            onClick={() => setListingFilter('all')}
          >
            All Listings ({properties.length})
          </button>
          {(Object.keys(LISTING_TYPE_LABELS) as PropertyListingType[]).map((key) => (
            <button
              key={key}
              type="button"
              className={listingFilter === key ? 'selected' : ''}
              onClick={() => setListingFilter(key)}
            >
              {LISTING_TYPE_LABELS[key]}
            </button>
          ))}
        </div>

        <label className="search-field prop-search-box">
          <Search size={17} />
          <input
            aria-label="Search properties"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, neighborhood, or city..."
          />
        </label>
      </div>

      {loading ? (
        <div className="empty-box">
          <Building2 size={34} />
          <h3>Loading properties...</h3>
          <p>Fetching the latest property listings from Supabase.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-box">
          <Building2 size={36} />
          <h3>No property listings match your filter</h3>
          <p>
            {properties.length === 0
              ? 'Be the first verified member to list a property on Yakaji Digital Hub.'
              : 'Try clearing your search filter or switching listing categories.'}
          </p>
          <button type="button" className="primary-btn" onClick={handleOpenCreateForm}>
            <Plus size={16} /> List a Property
          </button>
        </div>
      ) : (
        <section className="prop-grid" aria-label="Property listings">
          {filtered.map((property) => {
            const isLiked = likedSet.has(property.id);
            const isOwner = canUserManageProperty(property, supabaseAuthId);
            const hasImage = Boolean(property.imageUrl) && !failedImages[property.id];
            const isBusy = busyPropertyId === property.id;

            return (
              <article
                className="product-card prop-card"
                key={property.id}
                onClick={() => setActiveProperty(property)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setActiveProperty(property);
                }}
                role="button"
                tabIndex={0}
              >
                <div className="product-media">
                  {hasImage ? (
                    <img
                      src={property.imageUrl}
                      alt={property.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [property.id]: true }))
                      }
                    />
                  ) : (
                    <div className="media-placeholder">
                      <Building2 size={34} />
                      <span>{PROPERTY_TYPE_LABELS[property.propertyType] || 'Property'}</span>
                    </div>
                  )}

                  <span className="product-tag">
                    {LISTING_TYPE_LABELS[property.listingType] || 'For Sale'}
                  </span>

                  <button
                    type="button"
                    className={isLiked ? 'favorite-btn saved' : 'favorite-btn'}
                    disabled={isBusy}
                    aria-label={
                      isLiked
                        ? `Remove ${property.title} from liked properties`
                        : `Like and save ${property.title}`
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!userSignedIn || !supabaseAuthId) {
                        onRequireAuth('Sign in with your Supabase account to like and save properties.');
                        return;
                      }
                      void onToggleLike(property);
                    }}
                  >
                    <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <div className="product-body">
                  <div className="product-meta-line">
                    <span className="product-meta-cat">
                      {formatPropertySpecsLine(property)}
                    </span>
                  </div>

                  <h3>{property.title}</h3>

                  <div className="prop-location-line">
                    <MapPin size={13} />
                    <span>{property.location}</span>
                  </div>

                  <p className="prop-desc-excerpt">{property.description}</p>

                  <div className="product-foot">
                    <div className="product-price-stack tabular-nums">
                      <b>{formatNaira(property.price)}</b>
                      <small className="price-usdt-line">
                        Listed by {isOwner ? 'You' : property.ownerName}
                      </small>
                    </div>

                    {isOwner ? (
                      <button
                        type="button"
                        className="prop-delete-btn"
                        disabled={isBusy}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Delete listing "${property.title}"?`)) {
                            void onDeleteProperty(property);
                          }
                        }}
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveProperty(property);
                        }}
                      >
                        View Details
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {activeProperty && (
        <div className="modal-backdrop" onClick={() => setActiveProperty(null)}>
          <article
            className="prop-detail-modal"
            onClick={(e) => e.stopPropagation()}
            aria-label={activeProperty.title}
          >
            <div className="prop-detail-head">
              <div>
                <span className="eyebrow">
                  {LISTING_TYPE_LABELS[activeProperty.listingType]} ·{' '}
                  {PROPERTY_TYPE_LABELS[activeProperty.propertyType]}
                </span>
                <h2>{activeProperty.title}</h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close property details"
                onClick={() => setActiveProperty(null)}
              >
                <X size={18} />
              </button>
            </div>

            {activeProperty.imageUrl && !failedImages[activeProperty.id] && (
              <div className="prop-detail-media">
                <img src={activeProperty.imageUrl} alt={activeProperty.title} />
              </div>
            )}

            <div className="prop-detail-meta">
              <strong className="tabular-nums">{formatNaira(activeProperty.price)}</strong>
              <span>{formatPropertySpecsLine(activeProperty)}</span>
            </div>

            <div className="prop-location-line">
              <MapPin size={15} />
              <span>{activeProperty.location}</span>
            </div>

            <p className="prop-detail-desc">{activeProperty.description}</p>

            <div className="prop-detail-owner-box">
              <div>
                <small>Listed by</small>
                <b>{activeProperty.ownerName}</b>
              </div>
              {activeProperty.contactPhone && (
                <div className="prop-phone-line">
                  <Phone size={14} />
                  <span>{activeProperty.contactPhone}</span>
                </div>
              )}
            </div>

            <div className="prop-detail-actions">
              <button
                type="button"
                className={likedSet.has(activeProperty.id) ? 'secondary-btn' : 'primary-btn'}
                disabled={busyPropertyId === activeProperty.id}
                onClick={() => {
                  if (!userSignedIn || !supabaseAuthId) {
                    setActiveProperty(null);
                    onRequireAuth('Sign in with your Supabase account to like and save properties.');
                    return;
                  }
                  void onToggleLike(activeProperty);
                }}
              >
                <Heart
                  size={15}
                  fill={likedSet.has(activeProperty.id) ? 'currentColor' : 'none'}
                />
                {likedSet.has(activeProperty.id) ? 'Saved in Profile' : 'Like & Save Property'}
              </button>

              {canUserManageProperty(activeProperty, supabaseAuthId) && (
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={busyPropertyId === activeProperty.id}
                  onClick={() => {
                    if (window.confirm(`Delete listing "${activeProperty.title}"?`)) {
                      void onDeleteProperty(activeProperty).then(() => setActiveProperty(null));
                    }
                  }}
                >
                  <Trash2 size={15} /> Delete Listing
                </button>
              )}
            </div>
          </article>
        </div>
      )}
    </main>
  );
}
