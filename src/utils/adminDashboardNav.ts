import {
  hasPermission,
  type PermissionAction,
  type PermissionCategory,
  type ResolvedAdminContext,
} from './multiAdmin';

export type AdminWorkspaceId =
  | 'overview'
  | 'orders'
  | 'catalog'
  | 'finance'
  | 'growth'
  | 'customers'
  | 'team'
  | 'alerts';

export type AdminWorkspaceDef = {
  id: AdminWorkspaceId;
  label: string;
  shortLabel: string;
  description: string;
  ownerOnly?: boolean;
};

export const ADMIN_WORKSPACES: AdminWorkspaceDef[] = [
  {
    id: 'overview',
    label: 'Overview',
    shortLabel: 'Overview',
    description: 'Live revenue, pending queues, and marketplace performance.',
  },
  {
    id: 'orders',
    label: 'Orders & Payments',
    shortLabel: 'Orders',
    description: 'Manage active orders, confirm payments, and check daily profit.',
  },
  {
    id: 'catalog',
    label: 'Products & Vendors',
    shortLabel: 'Catalog',
    description: 'Publish or approve products, manage shops, and review verifications.',
  },
  {
    id: 'finance',
    label: 'Finance & Crypto',
    shortLabel: 'Finance',
    description: 'Approve withdrawals, confirm wallet top-ups, and set crypto & fee rules.',
  },
  {
    id: 'growth',
    label: 'Support & Affiliates',
    shortLabel: 'Support',
    description: 'Reply to live customer support, broadcast announcements, and run affiliates.',
  },
  {
    id: 'customers',
    label: 'Customers',
    shortLabel: 'Customers',
    description: 'Search registered customer accounts, orders, and password recovery tools.',
  },
  {
    id: 'team',
    label: 'Owner & Admins',
    shortLabel: 'Admins',
    description: 'Add, edit, suspend, or remove team admins, roles, 2FA security, and backups.',
    ownerOnly: true,
  },
  {
    id: 'alerts',
    label: 'My Alerts & Security',
    shortLabel: 'Alerts',
    description: 'Role-routed marketplace alerts and personal security settings.',
  },
];

export type AdminWorkspacePermissions = {
  isPrimaryOwner: boolean;
  can: (category: PermissionCategory, action?: PermissionAction) => boolean;
};

export function createAdminWorkspaceChecker(
  isPrimaryOwner: boolean,
  adminProfile?: ResolvedAdminContext | null
): AdminWorkspacePermissions {
  return {
    isPrimaryOwner,
    can: (category: PermissionCategory, action: PermissionAction = 'view') =>
      isPrimaryOwner || (adminProfile ? hasPermission(adminProfile, category, action) : false),
  };
}

export function isWorkspaceVisible(
  workspaceId: AdminWorkspaceId,
  perms: AdminWorkspacePermissions
): boolean {
  const { isPrimaryOwner, can } = perms;
  switch (workspaceId) {
    case 'overview':
      return can('dashboard', 'view') || can('analytics', 'view');
    case 'orders':
      return can('orders', 'view') || can('financial', 'view') || can('commissions', 'view');
    case 'catalog':
      return can('products', 'view') || can('vendors', 'view') || can('marketing', 'view');
    case 'finance':
      return (
        can('withdrawals', 'view') ||
        can('deposits', 'view') ||
        can('financial', 'view') ||
        can('wallet', 'create') ||
        can('wallet', 'manage') ||
        can('settings', 'view')
      );
    case 'growth':
      return (
        can('support', 'view') ||
        can('affiliates', 'view') ||
        can('marketing', 'view') ||
        can('notifications', 'view')
      );
    case 'customers':
      return can('customers', 'view');
    case 'team':
      return isPrimaryOwner;
    case 'alerts':
      return true;
    default:
      return false;
  }
}

export function getVisibleAdminWorkspaces(perms: AdminWorkspacePermissions): AdminWorkspaceDef[] {
  return ADMIN_WORKSPACES.filter((ws) => isWorkspaceVisible(ws.id, perms));
}

const ELEMENT_TO_WORKSPACE: Record<string, AdminWorkspaceId> = {
  'admin-overview': 'overview',
  'admin-analytics': 'overview',
  'admin-sales-reports': 'overview',

  'admin-orders': 'orders',
  'admin-payments': 'orders',
  'admin-commission-profit': 'orders',
  'admin-order-history': 'orders',

  'admin-products': 'catalog',
  'product-editor': 'catalog',
  'admin-vendors': 'catalog',
  'admin-verifications': 'catalog',
  'admin-boosts': 'catalog',
  'admin-coupons': 'catalog',

  'admin-withdrawals': 'finance',
  'admin-topups': 'finance',
  'admin-vendor-funding': 'finance',
  'admin-customer-funding': 'finance',
  'admin-crypto': 'finance',
  'admin-finance': 'finance',

  'admin-support': 'growth',
  'admin-announcements': 'growth',
  'admin-affiliate-marketing': 'growth',

  'admin-users': 'customers',

  'admin-owner-control': 'team',
  'admin-management': 'team',
  'admin-security': 'team',
  'admin-backups': 'team',

  'admin-my-notifications': 'alerts',
};

export function resolveWorkspaceForAdminTarget(
  sectionOrHash?: string | null,
  perms?: AdminWorkspacePermissions
): AdminWorkspaceId {
  const clean = String(sectionOrHash || '')
    .trim()
    .replace(/^#/, '');

  let target: AdminWorkspaceId | undefined = ELEMENT_TO_WORKSPACE[clean];
  if (!target && clean) {
    if (ADMIN_WORKSPACES.some((w) => w.id === clean)) {
      target = clean as AdminWorkspaceId;
    }
  }

  if (target && (!perms || isWorkspaceVisible(target, perms))) {
    return target;
  }

  if (perms) {
    const visible = getVisibleAdminWorkspaces(perms);
    if (visible.length > 0) return visible[0].id;
  }

  return 'overview';
}

export type AdminAttentionCounts = {
  pendingOrders: number;
  pendingPayments: number;
  pendingProducts: number;
  pendingVendors: number;
  pendingVerifications: number;
  pendingBoosts: number;
  pendingWithdrawals: number;
  pendingTopups: number;
  pendingAffiliates: number;
  waitingSupport: number;
};

export function computeWorkspaceBadgeCount(
  workspaceId: AdminWorkspaceId,
  counts: AdminAttentionCounts
): number {
  switch (workspaceId) {
    case 'orders':
      return counts.pendingOrders + counts.pendingPayments;
    case 'catalog':
      return counts.pendingProducts + counts.pendingVendors + counts.pendingVerifications + counts.pendingBoosts;
    case 'finance':
      return counts.pendingWithdrawals + counts.pendingTopups;
    case 'growth':
      return counts.waitingSupport + counts.pendingAffiliates;
    default:
      return 0;
  }
}

export function suggestAdminUsername(fullName: string, email: string): string {
  const localPart = String(email || '').split('@')[0] || '';
  const source = localPart || fullName || '';
  const cleaned = source
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .replace(/\.{2,}/g, '.');
  if (cleaned.length >= 3) return cleaned.slice(0, 32);
  if (cleaned.length > 0) return `${cleaned}adm`.slice(0, 32);
  return '';
}
