import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWorkspaceBadgeCount,
  createAdminWorkspaceChecker,
  getVisibleAdminWorkspaces,
  resolveWorkspaceForAdminTarget,
  suggestAdminUsername,
} from './adminDashboardNav';
import { createEmptyPermissionMatrix, type ResolvedAdminContext } from './multiAdmin';

function buildSubAdminContext(overrides: Partial<ResolvedAdminContext['permissions']>): ResolvedAdminContext {
  const perms = createEmptyPermissionMatrix(false);
  for (const [cat, patch] of Object.entries(overrides)) {
    (perms as any)[cat] = { ...(perms as any)[cat], ...patch };
  }
  return {
    isAdmin: true,
    isPrimaryOwner: false,
    adminId: 'adm-test-1',
    userId: 'usr-test-1',
    email: 'staff@yakaji.test',
    name: 'Staff Member',
    username: 'staff',
    roleId: 'custom',
    roleName: 'Staff Role',
    status: 'active',
    sessionVersion: 1,
    twoFactorEnabled: false,
    permissions: perms,
  };
}

test('getVisibleAdminWorkspaces exposes Owner & Admins only to Primary Owner', () => {
  const ownerChecker = createAdminWorkspaceChecker(true, null);
  const ownerSpaces = getVisibleAdminWorkspaces(ownerChecker).map((s) => s.id);
  assert.ok(ownerSpaces.includes('team'));
  assert.ok(ownerSpaces.includes('overview'));
  assert.ok(ownerSpaces.includes('orders'));
  assert.ok(ownerSpaces.includes('finance'));

  const orderStaff = buildSubAdminContext({
    dashboard: { view: true, create: false, edit: false, delete: false, approve: false, reject: false, manage: false },
    orders: { view: true, create: false, edit: true, delete: false, approve: true, reject: false, manage: true },
  });
  const staffChecker = createAdminWorkspaceChecker(false, orderStaff);
  const staffSpaces = getVisibleAdminWorkspaces(staffChecker).map((s) => s.id);
  assert.equal(staffSpaces.includes('team'), false);
  assert.equal(staffSpaces.includes('finance'), false);
  assert.ok(staffSpaces.includes('orders'));
  assert.ok(staffSpaces.includes('alerts'));
});

test('resolveWorkspaceForAdminTarget maps notification sections and hashes cleanly', () => {
  const ownerChecker = createAdminWorkspaceChecker(true, null);
  assert.equal(resolveWorkspaceForAdminTarget('admin-payments', ownerChecker), 'orders');
  assert.equal(resolveWorkspaceForAdminTarget('#admin-withdrawals', ownerChecker), 'finance');
  assert.equal(resolveWorkspaceForAdminTarget('admin-verifications', ownerChecker), 'catalog');
  assert.equal(resolveWorkspaceForAdminTarget('admin-boosts', ownerChecker), 'catalog');
  assert.equal(resolveWorkspaceForAdminTarget('admin-management', ownerChecker), 'team');
  assert.equal(resolveWorkspaceForAdminTarget('admin-support', ownerChecker), 'growth');
  assert.equal(resolveWorkspaceForAdminTarget('admin-users', ownerChecker), 'customers');

  const financeStaff = buildSubAdminContext({
    withdrawals: { view: true, create: false, edit: true, delete: false, approve: true, reject: true, manage: true },
  });
  const financeChecker = createAdminWorkspaceChecker(false, financeStaff);
  // Staff without team access falls back safely to their first permitted workspace
  assert.equal(resolveWorkspaceForAdminTarget('admin-management', financeChecker), 'finance');
  assert.equal(resolveWorkspaceForAdminTarget('admin-withdrawals', financeChecker), 'finance');
});

test('computeWorkspaceBadgeCount totals urgent pending items per workspace', () => {
  const counts = {
    pendingOrders: 3,
    pendingPayments: 2,
    pendingProducts: 4,
    pendingVendors: 1,
    pendingVerifications: 2,
    pendingBoosts: 2,
    pendingWithdrawals: 5,
    pendingTopups: 1,
    pendingAffiliates: 2,
    waitingSupport: 3,
  };
  assert.equal(computeWorkspaceBadgeCount('orders', counts), 5);
  assert.equal(computeWorkspaceBadgeCount('catalog', counts), 9);
  assert.equal(computeWorkspaceBadgeCount('finance', counts), 6);
  assert.equal(computeWorkspaceBadgeCount('growth', counts), 5);
  assert.equal(computeWorkspaceBadgeCount('overview', counts), 0);
});

test('suggestAdminUsername generates valid 3-32 char lowercase username from email or name', () => {
  assert.equal(suggestAdminUsername('Ibrahim Musa', 'ibrahim.orders@gmail.com'), 'ibrahim.orders');
  assert.equal(suggestAdminUsername('Aliyu Sani', ''), 'aliyu.sani');
  assert.equal(suggestAdminUsername('AB', ''), 'abadm');
  assert.match(suggestAdminUsername('Fatima Bello', 'fatima+ops@company.ng'), /^[a-z0-9._-]{3,32}$/);
});
