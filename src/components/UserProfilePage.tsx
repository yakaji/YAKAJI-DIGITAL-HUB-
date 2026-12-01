import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Building2,
  Heart,
  LogIn,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import {
  LISTING_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
  formatPropertySpecsLine,
  type PropertyRecord,
} from '../utils/properties';

type ProfileData = {
  fullName?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  avatarUrl?: string;
};

type UserProfilePageProps = {
  user: {
    userId: string;
    email?: string;
    name?: string;
    supabaseAuthId?: string;
  } | null;
  profile: ProfileData | null;
  setProfile: (next: ProfileData) => void;
  avatarFile: File | null;
  setAvatarFile: (file: File | null) => void;
  onSaveProfile: (e: FormEvent) => Promise<void>;
  profileBusy: boolean;
  likedProperties: PropertyRecord[];
  listedProperties: PropertyRecord[];
  loadingProperties: boolean;
  busyPropertyId?: string;
  onNavigateHome: () => void;
  onNavigateLogin: () => void;
  onNavigateSignup: () => void;
  onNavigateProperties: () => void;
  onNavigateListProperty?: () => void;
  onUnlikeProperty: (property: PropertyRecord) => Promise<void>;
  onDeleteProperty: (property: PropertyRecord) => Promise<void>;
};

function formatNaira(amount: number): string {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`;
}

export function UserProfilePage({
  user,
  profile,
  setProfile,
  avatarFile,
  setAvatarFile,
  onSaveProfile,
  profileBusy,
  likedProperties,
  listedProperties,
  loadingProperties,
  busyPropertyId,
  onNavigateHome,
  onNavigateLogin,
  onNavigateSignup,
  onNavigateProperties,
  onNavigateListProperty,
  onUnlikeProperty,
  onDeleteProperty,
}: UserProfilePageProps) {
  const [editingAccount, setEditingAccount] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  if (!user) {
    return (
      <main className="ydh-container prop-page">
        <button type="button" className="back-link" onClick={onNavigateHome}>
          <ArrowLeft size={16} /> Back to marketplace
        </button>

        <section className="panel centered profile-auth-empty">
          <div className="auth-status-icon">
            <UserRound size={24} />
          </div>
          <h2>Sign in to view your User Profile</h2>
          <p>
            Log in with your Supabase account to see the properties you liked, manage the properties you listed, and update your contact profile.
          </p>
          <div className="profile-empty-actions">
            <button type="button" className="primary-btn" onClick={onNavigateLogin}>
              <LogIn size={16} /> Sign In
            </button>
            <button type="button" className="secondary-btn" onClick={onNavigateSignup}>
              Create Account
            </button>
          </div>
        </section>
      </main>
    );
  }

  const displayName = profile?.fullName || user.name || user.email?.split('@')[0] || 'Account Member';
  const displayEmail = profile?.email || user.email || '';

  return (
    <main className="ydh-container prop-page">
      <button type="button" className="back-link" onClick={onNavigateHome}>
        <ArrowLeft size={16} /> Back to marketplace
      </button>

      <section className="profile-overview-card" aria-label="User account overview">
        <div className="profile-overview-identity">
          {profile?.avatarUrl ? (
            <img className="profile-large-avatar" src={profile.avatarUrl} alt={displayName} />
          ) : (
            <div className="profile-large-avatar avatar-placeholder">
              <UserRound size={34} />
            </div>
          )}

          <div className="profile-overview-copy">
            <span className="eyebrow">USER PROFILE · SUPABASE AUTH</span>
            <h1>{displayName}</h1>
            <p className="profile-email-line">{displayEmail}</p>
            {user.supabaseAuthId && (
              <p className="profile-verified-line">
                <ShieldCheck size={14} /> Verified account identity linked to Supabase
              </p>
            )}
          </div>
        </div>

        <div className="profile-overview-right">
          <div className="profile-stat-pair">
            <div className="profile-stat-box">
              <strong className="tabular-nums">{likedProperties.length}</strong>
              <span>Liked Properties</span>
            </div>
            <div className="profile-stat-box">
              <strong className="tabular-nums">{listedProperties.length}</strong>
              <span>Listed Properties</span>
            </div>
          </div>

          <div className="profile-overview-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={onNavigateProperties}
            >
              <Plus size={15} /> Browse &amp; List Properties
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setEditingAccount((prev) => !prev)}
            >
              {editingAccount ? 'Hide Account Form' : 'Edit Account Details'}
            </button>
          </div>
        </div>
      </section>

      {editingAccount && (
        <section className="profile-edit-wrap" aria-label="Edit account profile">
          <form className="panel form-panel profile-form" onSubmit={onSaveProfile}>
            <div className="profile-picture-row">
              {profile?.avatarUrl ? (
                <img className="profile-large-avatar" src={profile.avatarUrl} alt="Profile" />
              ) : (
                <div className="profile-large-avatar avatar-placeholder">
                  <UserRound size={38} />
                </div>
              )}
              <label className="avatar-picker">
                Upload profile picture
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                />
                <small>
                  {avatarFile ? avatarFile.name : 'Optional · JPG, PNG or WebP · up to 8MB'}
                </small>
              </label>
            </div>
            <label>
              Full name
              <input
                required
                value={profile?.fullName || ''}
                onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
              />
            </label>
            <label>
              Email address
              <input value={displayEmail} disabled />
            </label>
            <label>
              Phone number
              <input
                required
                type="tel"
                value={profile?.phone || ''}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                placeholder="+234..."
              />
            </label>
            <label>
              WhatsApp number
              <input
                type="tel"
                value={profile?.whatsapp || ''}
                onChange={(e) => setProfile({ ...profile, whatsapp: e.target.value })}
                placeholder="Optional"
              />
            </label>
            <label className="full-field">
              Home / delivery address
              <textarea
                rows={2}
                value={profile?.address || ''}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
              />
            </label>
            <label>
              City
              <input
                value={profile?.city || ''}
                onChange={(e) => setProfile({ ...profile, city: e.target.value })}
              />
            </label>
            <label>
              State
              <input
                value={profile?.state || ''}
                onChange={(e) => setProfile({ ...profile, state: e.target.value })}
              />
            </label>
            <label>
              Country
              <input
                value={profile?.country || 'Nigeria'}
                onChange={(e) => setProfile({ ...profile, country: e.target.value })}
              />
            </label>
            <button className="primary-btn" disabled={profileBusy}>
              {profileBusy ? 'Saving profile...' : 'Save profile details'}
            </button>
          </form>
        </section>
      )}

      <section className="profile-prop-section" aria-label="Properties you liked">
        <div className="section-head">
          <div>
            <span className="eyebrow">SAVED BY YOU</span>
            <h2>Properties You Liked</h2>
            <p>Properties you liked and saved to your Supabase account.</p>
          </div>
          <button type="button" className="view-all-link" onClick={onNavigateProperties}>
            Browse Properties
          </button>
        </div>

        {loadingProperties ? (
          <div className="empty-box">
            <Heart size={30} />
            <h3>Loading liked properties...</h3>
          </div>
        ) : likedProperties.length === 0 ? (
          <div className="empty-box">
            <Heart size={32} />
            <h3>No liked properties yet</h3>
            <p>Tap the heart icon on any property in the directory to save it here.</p>
            <button type="button" className="primary-btn" onClick={onNavigateProperties}>
              Explore Properties
            </button>
          </div>
        ) : (
          <div className="prop-grid">
            {likedProperties.map((property) => {
              const hasImage =
                Boolean(property.imageUrl) && !failedImages[`liked:${property.id}`];
              const isBusy = busyPropertyId === property.id;
              return (
                <article className="product-card prop-card" key={property.id}>
                  <div className="product-media">
                    {hasImage ? (
                      <img
                        src={property.imageUrl}
                        alt={property.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [`liked:${property.id}`]: true,
                          }))
                        }
                      />
                    ) : (
                      <div className="media-placeholder">
                        <Building2 size={32} />
                        <span>{PROPERTY_TYPE_LABELS[property.propertyType] || 'Property'}</span>
                      </div>
                    )}
                    <span className="product-tag">
                      {LISTING_TYPE_LABELS[property.listingType] || 'For Sale'}
                    </span>
                    <button
                      type="button"
                      className="favorite-btn saved"
                      disabled={isBusy}
                      aria-label={`Remove ${property.title} from liked properties`}
                      onClick={() => void onUnlikeProperty(property)}
                    >
                      <Heart size={16} fill="currentColor" />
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
                        <small className="price-usdt-line">By {property.ownerName}</small>
                      </div>
                      <button
                        type="button"
                        className="prop-unlike-btn"
                        disabled={isBusy}
                        onClick={() => void onUnlikeProperty(property)}
                      >
                        Unlike
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="profile-prop-section" aria-label="Properties you listed">
        <div className="section-head">
          <div>
            <span className="eyebrow">YOUR LISTINGS</span>
            <h2>Properties You Listed</h2>
            <p>Properties published under your Supabase account.</p>
          </div>
          <button
            type="button"
            className="primary-btn"
            onClick={onNavigateListProperty || onNavigateProperties}
          >
            <Plus size={15} /> List New Property
          </button>
        </div>

        {loadingProperties ? (
          <div className="empty-box">
            <Building2 size={30} />
            <h3>Loading your listings...</h3>
          </div>
        ) : listedProperties.length === 0 ? (
          <div className="empty-box">
            <Building2 size={32} />
            <h3>You have not listed any properties yet</h3>
            <p>Publish a house, apartment, duplex, land, or office space linked to your profile.</p>
            <button
              type="button"
              className="primary-btn"
              onClick={onNavigateListProperty || onNavigateProperties}
            >
              <Plus size={15} /> List Your First Property
            </button>
          </div>
        ) : (
          <div className="prop-grid">
            {listedProperties.map((property) => {
              const hasImage =
                Boolean(property.imageUrl) && !failedImages[`listed:${property.id}`];
              const isBusy = busyPropertyId === property.id;
              return (
                <article className="product-card prop-card" key={property.id}>
                  <div className="product-media">
                    {hasImage ? (
                      <img
                        src={property.imageUrl}
                        alt={property.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [`listed:${property.id}`]: true,
                          }))
                        }
                      />
                    ) : (
                      <div className="media-placeholder">
                        <Building2 size={32} />
                        <span>{PROPERTY_TYPE_LABELS[property.propertyType] || 'Property'}</span>
                      </div>
                    )}
                    <span className="product-tag">
                      {LISTING_TYPE_LABELS[property.listingType] || 'For Sale'}
                    </span>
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
                        <small className="price-usdt-line">Active listing</small>
                      </div>
                      <button
                        type="button"
                        className="prop-delete-btn"
                        disabled={isBusy}
                        onClick={() => {
                          if (window.confirm(`Delete listing "${property.title}"?`)) {
                            void onDeleteProperty(property);
                          }
                        }}
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
