export const PRIMARY_OWNER_EMAIL = 'salimaminu103@gmail.com';
export const PRIMARY_OWNER_USER_ID = 'owner-salimaminu103';
export const PRIMARY_OWNER_ADMIN_ID = 'adm-owner-salimaminu103';

export const ADMIN_SESSION_MAX_SECONDS = 60 * 60 * 12; // 12 hours max admin session
export const ADMIN_SESSION_IDLE_SECONDS = 60 * 60 * 2; // 2 hours idle timeout

export const PERMISSION_CATEGORIES = [
  'dashboard',
  'customers',
  'vendors',
  'affiliates',
  'orders',
  'products',
  'financial',
  'wallet',
  'withdrawals',
  'deposits',
  'commissions',
  'marketing',
  'support',
  'analytics',
  'notifications',
  'administrators',
  'settings',
] as const;

export type PermissionCategory = (typeof PERMISSION_CATEGORIES)[number];

export const PERMISSION_ACTIONS = [
  'view',
  'create',
  'edit',
  'delete',
  'approve',
  'reject',
  'manage',
] as const;

export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export type CategoryPermissions = Record<PermissionAction, boolean>;
export type AdminPermissionMatrix = Record<PermissionCategory, CategoryPermissions>;

export type PermissionCategoryMeta = {
  key: PermissionCategory;
  label: string;
  description: string;
  sensitive?: boolean;
};

export const PERMISSION_CATEGORY_META: PermissionCategoryMeta[] = [
  { key: 'dashboard', label: 'Dashboard Access', description: 'Access the marketplace administration workspace and summary KPIs.' },
  { key: 'customers', label: 'Customer Management', description: 'Inspect customer directory, profiles, addresses, and account recovery.' },
  { key: 'vendors', label: 'Vendor Management', description: 'Review vendor registrations, KYC verification, approve, suspend, or reactivate shops.' },
  { key: 'affiliates', label: 'Affiliate Management', description: 'Review affiliate applicants, partner statuses, and affiliate links.' },
  { key: 'orders', label: 'Order Management', description: 'View customer orders, update fulfillment stages, tracking, and cancellations.' },
  { key: 'products', label: 'Product Management', description: 'Create, edit, approve, reject, feature, or remove marketplace listings.' },
  { key: 'financial', label: 'Financial Management', description: 'Confirm payments, review payment proofs, process refunds, and view revenue ledgers.', sensitive: true },
  { key: 'wallet', label: 'Wallet Management', description: 'Audit wallet transactions and perform manual wallet credits.', sensitive: true },
  { key: 'withdrawals', label: 'Withdrawal Management', description: 'Review, approve, reject, and settle customer/vendor/affiliate bank withdrawals.', sensitive: true },
  { key: 'deposits', label: 'Deposit Management', description: 'Verify incoming wallet funding deposits and Paystack top-up confirmations.', sensitive: true },
  { key: 'commissions', label: 'Commission Management', description: 'Manage vendor and affiliate commission rates and monitor marketplace profits.', sensitive: true },
  { key: 'marketing', label: 'Marketing Management', description: 'Create and manage coupons, announcements, banners, and promotional campaigns.' },
  { key: 'support', label: 'Support Management', description: 'Respond to customer complaints, support chat threads, and order disputes.' },
  { key: 'analytics', label: 'Analytics & Reports', description: 'View sales trends, profit calendars, vendor rankings, and marketplace reports.' },
  { key: 'notifications', label: 'Notification Management', description: 'Receive and broadcast operational alerts and platform notifications.' },
  { key: 'administrators', label: 'Administrator Management', description: 'View or oversee administrator directory, invitations, and audit logs.', sensitive: true },
  { key: 'settings', label: 'Marketplace Settings', description: 'Configure fees, crypto checkout networks, email automation, and platform security.', sensitive: true },
];

export const ADMIN_PRESET_ROLE_IDS = [
  'primary_owner',
  'full_access_admin',
  'order_admin',
  'finance_admin',
  'support_admin',
  'vendor_admin',
  'affiliate_admin',
  'product_content_admin',
] as const;

export type PresetAdminRoleId = (typeof ADMIN_PRESET_ROLE_IDS)[number];

export type AdminAccountStatus = 'active' | 'suspended' | 'invited' | 'removed';

export type AdminRoleRecord = {
  id: string;
  name: string;
  slug: string;
  description: string;
  isSystem: boolean;
  isOwnerRole: boolean;
  permissions: AdminPermissionMatrix;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
};

export type AdminAccountRecord = {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  username: string;
  roleId: string;
  roleName: string;
  isPrimaryOwner: boolean;
  status: AdminAccountStatus;
  customPermissions?: Partial<Record<PermissionCategory, Partial<CategoryPermissions>>>;
  effectivePermissions?: AdminPermissionMatrix;
  twoFactorEnabled: boolean;
  twoFactorMethod?: 'email_otp' | 'totp' | 'none';
  sessionVersion: number;
  invitedBy?: string;
  invitedAt?: string;
  activatedAt?: string;
  suspendedAt?: string;
  suspendedReason?: string;
  removedAt?: string;
  lastLoginAt?: string;
  lastLoginIp?: string;
  lastActivityAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type AdminInvitationRecord = {
  id: string;
  adminId: string;
  fullName: string;
  email: string;
  phone: string;
  username: string;
  roleId: string;
  roleName: string;
  customPermissions?: Partial<Record<PermissionCategory, Partial<CategoryPermissions>>>;
  tokenHash: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expiresAt: string;
  invitedByUserId: string;
  invitedByEmail: string;
  invitedByName: string;
  acceptedAt?: string;
  revokedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type AdminActivityLogRecord = {
  id: string;
  adminId: string;
  adminUserId: string;
  adminName: string;
  adminEmail: string;
  roleName: string;
  isPrimaryOwner: boolean;
  actionPerformed: string;
  category: PermissionCategory | 'security' | 'auth' | 'system';
  targetType: string;
  targetId: string;
  summary: string;
  previousState?: Record<string, unknown> | null;
  updatedState?: Record<string, unknown> | null;
  ipAddress: string;
  sessionInfo: string;
  accountStatus: string;
  createdAt: string;
};

export type AdminLoginEventRecord = {
  id: string;
  adminId: string;
  email: string;
  adminName: string;
  roleName: string;
  outcome: 'success' | 'failed' | 'blocked_suspended' | 'blocked_removed' | '2fa_challenge' | 'logout';
  reason?: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
};

export const ADMIN_NOTIFICATION_EVENT_TYPES = [
  'new_order',
  'vendor_registration',
  'affiliate_registration',
  'pending_deposit',
  'pending_withdrawal',
  'support_complaint',
  'order_cancellation',
  'payment_confirmation',
  'marketplace_event',
] as const;

export type AdminNotificationEventType = (typeof ADMIN_NOTIFICATION_EVENT_TYPES)[number];

export const ADMIN_NOTIFICATION_EVENT_META: Array<{
  key: AdminNotificationEventType;
  label: string;
  description: string;
  requiredCategory: PermissionCategory;
}> = [
  { key: 'new_order', label: 'New Orders', description: 'Alert when a customer places a new order.', requiredCategory: 'orders' },
  { key: 'vendor_registration', label: 'New Vendor Registrations', description: 'Alert when a vendor submits a shop or KYC verification.', requiredCategory: 'vendors' },
  { key: 'affiliate_registration', label: 'New Affiliate Registrations', description: 'Alert when an affiliate marketer applies to join.', requiredCategory: 'affiliates' },
  { key: 'pending_deposit', label: 'Pending Deposits / Wallet Top-Ups', description: 'Alert on bank transfers or wallet funding awaiting confirmation.', requiredCategory: 'deposits' },
  { key: 'pending_withdrawal', label: 'Pending Withdrawals', description: 'Alert on customer, vendor, or affiliate payout requests.', requiredCategory: 'withdrawals' },
  { key: 'support_complaint', label: 'Customer Support & Complaints', description: 'Alert when a customer opens a live support escalation or dispute.', requiredCategory: 'support' },
  { key: 'order_cancellation', label: 'Order Cancellations & Refunds', description: 'Alert on order cancellations, returns, or refund requests.', requiredCategory: 'orders' },
  { key: 'payment_confirmation', label: 'Payment Confirmations', description: 'Alert when Paystack, crypto, or bank payments clear.', requiredCategory: 'financial' },
  { key: 'marketplace_event', label: 'Important Marketplace Events', description: 'Security notices, role updates, system health, and major broadcasts.', requiredCategory: 'dashboard' },
];

export type AdminNotificationPrefRecord = {
  id: string; // matches adminId
  adminId: string;
  email: string;
  roleName: string;
  enabledEvents: Record<AdminNotificationEventType, boolean>;
  updatedAt: string;
  updatedBy: string;
};

export type ResolvedAdminContext = {
  isAdmin: boolean;
  isPrimaryOwner: boolean;
  adminId: string;
  userId: string;
  email: string;
  name: string;
  username: string;
  roleId: string;
  roleName: string;
  status: AdminAccountStatus;
  sessionVersion: number;
  twoFactorEnabled: boolean;
  permissions: AdminPermissionMatrix;
};

export function createEmptyPermissionMatrix(fill = false): AdminPermissionMatrix {
  const matrix = {} as AdminPermissionMatrix;
  for (const cat of PERMISSION_CATEGORIES) {
    matrix[cat] = {
      view: fill,
      create: fill,
      edit: fill,
      delete: fill,
      approve: fill,
      reject: fill,
      manage: fill,
    };
  }
  return matrix;
}

function withCategoryGrants(
  grants: Partial<Record<PermissionCategory, Partial<CategoryPermissions> | 'all' | 'readonly'>>
): AdminPermissionMatrix {
  const matrix = createEmptyPermissionMatrix(false);
  for (const [catKey, value] of Object.entries(grants)) {
    const cat = catKey as PermissionCategory;
    if (!matrix[cat]) continue;
    if (value === 'all') {
      matrix[cat] = {
        view: true,
        create: true,
        edit: true,
        delete: true,
        approve: true,
        reject: true,
        manage: true,
      };
    } else if (value === 'readonly') {
      matrix[cat] = {
        view: true,
        create: false,
        edit: false,
        delete: false,
        approve: false,
        reject: false,
        manage: false,
      };
    } else if (value && typeof value === 'object') {
      matrix[cat] = {
        ...matrix[cat],
        ...Object.fromEntries(
          PERMISSION_ACTIONS.map((action) => [action, Boolean(value[action])])
        ),
      } as CategoryPermissions;
    }
  }
  return matrix;
}

export function getPresetAdminRoles(now = '2026-01-01T00:00:00.000Z'): AdminRoleRecord[] {
  return [
    {
      id: 'primary_owner',
      name: 'Primary Owner Admin',
      slug: 'primary-owner',
      description: 'Permanent Super Owner with complete unrestricted authority over the marketplace, finances, settings, and all administrators.',
      isSystem: true,
      isOwnerRole: true,
      permissions: createEmptyPermissionMatrix(true),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'full_access_admin',
      name: 'Full Access Admin',
      slug: 'full-access-admin',
      description: 'Senior marketplace administrator with full operational capabilities across orders, products, vendors, affiliates, finance, and support. Cannot modify or remove the Primary Owner.',
      isSystem: true,
      isOwnerRole: false,
      permissions: withCategoryGrants({
        dashboard: 'all',
        customers: 'all',
        vendors: 'all',
        affiliates: 'all',
        orders: 'all',
        products: 'all',
        financial: 'all',
        wallet: 'all',
        withdrawals: 'all',
        deposits: 'all',
        commissions: 'all',
        marketing: 'all',
        support: 'all',
        analytics: 'all',
        notifications: 'all',
        administrators: 'readonly',
        settings: 'readonly',
      }),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'order_admin',
      name: 'Order Management Admin',
      slug: 'order-admin',
      description: 'Reviews incoming orders, confirms and processes fulfilment, updates delivery tracking, handles cancellations, and responds to order questions.',
      isSystem: true,
      isOwnerRole: false,
      permissions: withCategoryGrants({
        dashboard: 'readonly',
        orders: { view: true, create: false, edit: true, delete: false, approve: true, reject: true, manage: true },
        customers: 'readonly',
        support: { view: true, create: true, edit: true, delete: false, approve: false, reject: false, manage: false },
        notifications: 'readonly',
      }),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'finance_admin',
      name: 'Finance Admin',
      slug: 'finance-admin',
      description: 'Audits transactions, verifies deposits/top-ups, approves/rejects withdrawals, monitors commissions, and generates financial reports.',
      isSystem: true,
      isOwnerRole: false,
      permissions: withCategoryGrants({
        dashboard: 'readonly',
        financial: 'all',
        wallet: { view: true, create: true, edit: true, delete: false, approve: true, reject: true, manage: true },
        withdrawals: { view: true, create: false, edit: true, delete: false, approve: true, reject: true, manage: true },
        deposits: { view: true, create: false, edit: true, delete: false, approve: true, reject: true, manage: true },
        commissions: { view: true, create: false, edit: true, delete: false, approve: true, reject: false, manage: true },
        analytics: 'readonly',
        orders: 'readonly',
        notifications: 'readonly',
      }),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'support_admin',
      name: 'Customer Support Admin',
      slug: 'support-admin',
      description: 'Handles live customer support chats, order inquiries, complaints, disputes, and support notifications.',
      isSystem: true,
      isOwnerRole: false,
      permissions: withCategoryGrants({
        dashboard: 'readonly',
        support: 'all',
        customers: 'readonly',
        orders: 'readonly',
        notifications: { view: true, create: true, edit: false, delete: false, approve: false, reject: false, manage: true },
      }),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'vendor_admin',
      name: 'Vendor Management Admin',
      slug: 'vendor-admin',
      description: 'Onboards and approves vendor shops, reviews KYC documents, suspends/reactivates shops, and tracks vendor sales reports.',
      isSystem: true,
      isOwnerRole: false,
      permissions: withCategoryGrants({
        dashboard: 'readonly',
        vendors: { view: true, create: false, edit: true, delete: false, approve: true, reject: true, manage: true },
        products: 'readonly',
        analytics: 'readonly',
        support: 'readonly',
        notifications: 'readonly',
      }),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'affiliate_admin',
      name: 'Affiliate Management Admin',
      slug: 'affiliate-admin',
      description: 'Reviews affiliate registrations, approves or suspends partners, monitors affiliate commissions and performance.',
      isSystem: true,
      isOwnerRole: false,
      permissions: withCategoryGrants({
        dashboard: 'readonly',
        affiliates: { view: true, create: false, edit: true, delete: false, approve: true, reject: true, manage: true },
        commissions: 'readonly',
        analytics: 'readonly',
        support: 'readonly',
        notifications: 'readonly',
      }),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'product_content_admin',
      name: 'Product and Content Admin',
      slug: 'product-content-admin',
      description: 'Creates, edits, reviews, and removes product listings, manages categories, announcements, coupons, and promotional content.',
      isSystem: true,
      isOwnerRole: false,
      permissions: withCategoryGrants({
        dashboard: 'readonly',
        products: 'all',
        marketing: 'all',
        notifications: { view: true, create: true, edit: true, delete: false, approve: false, reject: false, manage: true },
      }),
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function normalizePermissionMatrix(
  input?: unknown,
  fallbackFill = false
): AdminPermissionMatrix {
  const base = createEmptyPermissionMatrix(fallbackFill);
  if (!input || typeof input !== 'object') return base;
  const obj = input as Record<string, unknown>;
  for (const cat of PERMISSION_CATEGORIES) {
    const catVal = obj[cat];
    if (!catVal || typeof catVal !== 'object') continue;
    const catObj = catVal as Record<string, unknown>;
    for (const action of PERMISSION_ACTIONS) {
      if (typeof catObj[action] === 'boolean') {
        base[cat][action] = catObj[action] as boolean;
      }
    }
  }
  return base;
}

export function isPrimaryOwnerIdentity(identity?: {
  email?: string | null;
  userId?: string | null;
  adminId?: string | null;
  roleId?: string | null;
  isPrimaryOwner?: boolean | null;
}): boolean {
  if (!identity) return false;
  const email = String(identity.email || '').trim().toLowerCase();
  const userId = String(identity.userId || '').trim();
  const adminId = String(identity.adminId || '').trim();
  if (email === PRIMARY_OWNER_EMAIL) return true;
  if (userId === PRIMARY_OWNER_USER_ID) return true;
  if (adminId === PRIMARY_OWNER_ADMIN_ID) return true;
  return false;
}

export function resolveEffectivePermissions(
  rolePermissions: AdminPermissionMatrix,
  customOverrides?: Partial<Record<PermissionCategory, Partial<CategoryPermissions>>> | null,
  isPrimaryOwner = false
): AdminPermissionMatrix {
  if (isPrimaryOwner) {
    return createEmptyPermissionMatrix(true);
  }
  const resolved = normalizePermissionMatrix(rolePermissions, false);
  if (customOverrides && typeof customOverrides === 'object') {
    for (const cat of PERMISSION_CATEGORIES) {
      const patch = customOverrides[cat];
      if (!patch || typeof patch !== 'object') continue;
      for (const action of PERMISSION_ACTIONS) {
        if (typeof patch[action] === 'boolean') {
          resolved[cat][action] = Boolean(patch[action]);
        }
      }
    }
  }
  // Strict privilege-escalation guard: non-owner admins NEVER get administrator deletion/mutation power
  resolved.administrators.create = false;
  resolved.administrators.edit = false;
  resolved.administrators.delete = false;
  resolved.administrators.approve = false;
  resolved.administrators.reject = false;
  resolved.administrators.manage = false;
  // Non-owners always keep at least dashboard view if they are active admins
  if (
    PERMISSION_CATEGORIES.some((cat) =>
      cat !== 'dashboard' && PERMISSION_ACTIONS.some((act) => resolved[cat][act])
    )
  ) {
    resolved.dashboard.view = true;
  }
  return resolved;
}

export function hasPermission(
  ctx: Pick<ResolvedAdminContext, 'isAdmin' | 'isPrimaryOwner' | 'status' | 'permissions'> | null | undefined,
  category: PermissionCategory,
  action: PermissionAction = 'view'
): boolean {
  if (!ctx || !ctx.isAdmin) return false;
  if (ctx.status !== 'active') return false;
  if (ctx.isPrimaryOwner) return true;
  const catPerms = ctx.permissions?.[category];
  if (!catPerms) return false;
  if (catPerms[action]) return true;
  // Note: 'manage' implies create/edit/approve/reject/view within the same category,
  // EXCEPT sensitive financial approvals/rejections or explicit view gates still honor category scope.
  if (action !== 'delete' && Boolean(catPerms.manage)) {
    return true;
  }
  return false;
}

export function countEnabledPermissions(matrix?: AdminPermissionMatrix | null): number {
  if (!matrix) return 0;
  let count = 0;
  for (const cat of PERMISSION_CATEGORIES) {
    for (const act of PERMISSION_ACTIONS) {
      if (matrix[cat]?.[act]) count++;
    }
  }
  return count;
}

export function assertOwnerOnly(
  actor: Pick<ResolvedAdminContext, 'isPrimaryOwner' | 'isAdmin' | 'status'> | null | undefined,
  actionDescription = 'perform this action'
): { ok: true } | { ok: false; statusCode: number; error: string } {
  if (!actor || !actor.isAdmin || actor.status !== 'active') {
    return { ok: false, statusCode: 403, error: 'Active administrator access is required.' };
  }
  if (!actor.isPrimaryOwner) {
    return {
      ok: false,
      statusCode: 403,
      error: `Only the Primary Owner can ${actionDescription}.`,
    };
  }
  return { ok: true };
}

export function assertCanManageAdminTarget(
  actor: Pick<ResolvedAdminContext, 'isPrimaryOwner' | 'isAdmin' | 'status' | 'adminId' | 'userId'>,
  target: Pick<AdminAccountRecord, 'id' | 'userId' | 'email' | 'roleId' | 'isPrimaryOwner'>,
  operation:
    | 'edit'
    | 'suspend'
    | 'reactivate'
    | 'remove'
    | 'change_role'
    | 'change_permissions'
    | 'change_security'
    | 'transfer_ownership'
): { ok: true } | { ok: false; statusCode: number; error: string } {
  if (!actor.isAdmin || actor.status !== 'active') {
    return { ok: false, statusCode: 403, error: 'Active administrator access is required.' };
  }

  const targetIsOwner = isPrimaryOwnerIdentity({
    email: target.email,
    userId: target.userId,
    adminId: target.id,
    roleId: target.roleId,
    isPrimaryOwner: target.isPrimaryOwner,
  });

  if (targetIsOwner) {
    return {
      ok: false,
      statusCode: 403,
      error:
        'Protected Primary Owner account: no administrator can remove, suspend, demote, edit permissions, transfer ownership from, or alter security settings of the Primary Owner.',
    };
  }

  if (operation === 'transfer_ownership') {
    return {
      ok: false,
      statusCode: 403,
      error: 'Primary ownership is permanent and cannot be transferred to another administrator.',
    };
  }

  if (!actor.isPrimaryOwner) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Only the Primary Owner can appoint, edit, suspend, reactivate, or remove administrators.',
    };
  }

  if (target.id === actor.adminId || target.userId === actor.userId) {
    return {
      ok: false,
      statusCode: 403,
      error: 'You cannot perform this administrative mutation on your own account.',
    };
  }

  return { ok: true };
}

export function validateNewAdminInput(input: {
  fullName?: unknown;
  email?: unknown;
  phone?: unknown;
  username?: unknown;
  roleId?: unknown;
  status?: unknown;
  sendInvitation?: unknown;
  password?: unknown;
}):
  | {
      valid: true;
      data: {
        fullName: string;
        email: string;
        phone: string;
        username: string;
        roleId: string;
        status: 'active' | 'invited' | 'suspended';
        sendInvitation: boolean;
        password?: string;
      };
    }
  | { valid: false; error: string } {
  const fullName = String(input.fullName || '').trim();
  const email = String(input.email || '').trim().toLowerCase();
  const phone = String(input.phone || '').trim().slice(0, 30);
  const rawUsername = String(input.username || '')
    .trim()
    .toLowerCase()
    .replace(/^@+/, '');
  const roleId = String(input.roleId || '').trim();
  const sendInvitation = input.sendInvitation !== false;
  const rawStatus = String(input.status || (sendInvitation ? 'invited' : 'active')).trim().toLowerCase();
  const password = String(input.password || '');

  if (fullName.length < 2 || fullName.length > 100) {
    return { valid: false, error: 'Full name must be between 2 and 100 characters.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { valid: false, error: 'Please enter a valid administrator email address.' };
  }
  if (email === PRIMARY_OWNER_EMAIL) {
    return { valid: false, error: 'This email is reserved for the Primary Owner.' };
  }
  if (!/^[a-z0-9._-]{3,32}$/.test(rawUsername)) {
    return {
      valid: false,
      error: 'Administrator username must be 3–32 characters using letters, numbers, dots, hyphens, or underscores.',
    };
  }
  if (!roleId || roleId === 'primary_owner') {
    return { valid: false, error: 'Choose a valid administrator role (Primary Owner role cannot be assigned).' };
  }
  if (!['active', 'invited', 'suspended'].includes(rawStatus)) {
    return { valid: false, error: 'Invalid initial account status.' };
  }
  if (!sendInvitation && rawStatus === 'active') {
    if (password.length < 8 || password.length > 128) {
      return {
        valid: false,
        error: 'Direct activation without email invitation requires a temporary password (8–128 characters), or enable email invitation.',
      };
    }
  }

  return {
    valid: true,
    data: {
      fullName,
      email,
      phone,
      username: rawUsername,
      roleId,
      status: sendInvitation ? 'invited' : (rawStatus as 'active' | 'suspended'),
      sendInvitation,
      ...(password ? { password } : {}),
    },
  };
}

export function validateCustomRoleInput(input: {
  name?: unknown;
  description?: unknown;
  permissions?: unknown;
}):
  | {
      valid: true;
      data: {
        name: string;
        slug: string;
        description: string;
        permissions: AdminPermissionMatrix;
      };
    }
  | { valid: false; error: string } {
  const name = String(input.name || '').trim();
  const description = String(input.description || '').trim().slice(0, 300);
  if (name.length < 3 || name.length > 80) {
    return { valid: false, error: 'Role name must be between 3 and 80 characters.' };
  }
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug || slug === 'primary-owner') {
    return { valid: false, error: 'That role name is reserved or invalid.' };
  }
  const permissions = resolveEffectivePermissions(
    normalizePermissionMatrix(input.permissions, false),
    null,
    false
  );
  if (countEnabledPermissions(permissions) === 0) {
    return { valid: false, error: 'Select at least one permission for this custom administrator role.' };
  }
  return {
    valid: true,
    data: { name, slug, description, permissions },
  };
}

export function computeNotificationRecipientsForEvent(
  eventType: AdminNotificationEventType,
  admins: ResolvedAdminContext[],
  prefsByAdminId: Map<string, AdminNotificationPrefRecord>
): ResolvedAdminContext[] {
  const meta = ADMIN_NOTIFICATION_EVENT_META.find((m) => m.key === eventType);
  const requiredCat: PermissionCategory = meta?.requiredCategory || 'dashboard';

  return admins.filter((adm) => {
    if (!adm.isAdmin || adm.status !== 'active') return false;
    if (adm.isPrimaryOwner) {
      const ownerPref = prefsByAdminId.get(adm.adminId);
      if (ownerPref && ownerPref.enabledEvents[eventType] === false) return false;
      return true;
    }
    if (!hasPermission(adm, requiredCat, 'view')) return false;
    const pref = prefsByAdminId.get(adm.adminId);
    if (!pref) {
      // By default, admins only get notifications if explicitly enabled or matching their primary role focus
      return false;
    }
    return Boolean(pref.enabledEvents[eventType]);
  });
}

export function buildDefaultNotificationEventsForRole(
  permissions: AdminPermissionMatrix,
  isPrimaryOwner = false
): Record<AdminNotificationEventType, boolean> {
  const result = {} as Record<AdminNotificationEventType, boolean>;
  for (const item of ADMIN_NOTIFICATION_EVENT_META) {
    if (isPrimaryOwner) {
      result[item.key] = true;
    } else {
      result[item.key] = Boolean(permissions[item.requiredCategory]?.view);
    }
  }
  return result;
}

const SENSITIVE_KEY_PATTERN = /(password|hash|secret|token|pin|cvv|otp|codeHash|twoFactorSecret|privateKey)/i;

export function redactSensitiveFieldsForLog(
  value: unknown,
  depth = 0
): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  if (depth > 4) return { truncated: true };
  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      out[key] = '[REDACTED]';
      continue;
    }
    if (Array.isArray(raw)) {
      out[key] = raw.slice(0, 20).map((entry) =>
        entry && typeof entry === 'object' ? redactSensitiveFieldsForLog(entry, depth + 1) : entry
      );
      continue;
    }
    if (raw && typeof raw === 'object') {
      out[key] = redactSensitiveFieldsForLog(raw, depth + 1);
      continue;
    }
    if (typeof raw === 'string' && raw.length > 260) {
      out[key] = raw.slice(0, 260) + '…';
      continue;
    }
    out[key] = raw;
  }
  return out;
}

export function isAdminSessionExpired(params: {
  issuedAtMs?: number;
  lastActivityMs?: number;
  nowMs?: number;
  maxSessionSeconds?: number;
  idleTimeoutSeconds?: number;
}): { expired: boolean; reason?: 'max_age' | 'idle_timeout' } {
  const nowMs = params.nowMs ?? Date.now();
  const maxSec = params.maxSessionSeconds ?? ADMIN_SESSION_MAX_SECONDS;
  const idleSec = params.idleTimeoutSeconds ?? ADMIN_SESSION_IDLE_SECONDS;

  if (typeof params.issuedAtMs === 'number' && Number.isFinite(params.issuedAtMs)) {
    if (nowMs - params.issuedAtMs > maxSec * 1000) {
      return { expired: true, reason: 'max_age' };
    }
  }
  if (typeof params.lastActivityMs === 'number' && Number.isFinite(params.lastActivityMs)) {
    if (nowMs - params.lastActivityMs > idleSec * 1000) {
      return { expired: true, reason: 'idle_timeout' };
    }
  }
  return { expired: false };
}

export function sanitizeAnalyticsForAdmin(
  analytics: Record<string, unknown>,
  ctx: ResolvedAdminContext
): Record<string, unknown> {
  const canFinancial = hasPermission(ctx, 'financial', 'view');
  const canCommissions = hasPermission(ctx, 'commissions', 'view');
  if (ctx.isPrimaryOwner || (canFinancial && canCommissions)) {
    return analytics;
  }

  const copy: Record<string, unknown> = { ...analytics };
  if (!canFinancial) {
    delete copy.paidRevenue;
    delete copy.monthlyTrend;
    if (copy.reports && typeof copy.reports === 'object') {
      const filteredReports: Record<string, unknown> = {};
      for (const [period, val] of Object.entries(copy.reports as Record<string, Record<string, unknown>>)) {
        filteredReports[period] = {
          orders: val?.orders ?? 0,
          unitsSold: val?.unitsSold ?? 0,
        };
      }
      copy.reports = filteredReports;
    }
  }
  if (!canCommissions) {
    delete copy.commissionAnalytics;
  }
  return copy;
}
