import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ADMIN_PRESET_ROLE_IDS,
  PERMISSION_ACTIONS,
  PERMISSION_CATEGORIES,
  PRIMARY_OWNER_ADMIN_ID,
  PRIMARY_OWNER_EMAIL,
  PRIMARY_OWNER_USER_ID,
  assertCanManageAdminTarget,
  assertOwnerOnly,
  buildDefaultNotificationEventsForRole,
  computeNotificationRecipientsForEvent,
  countEnabledPermissions,
  createEmptyPermissionMatrix,
  getPresetAdminRoles,
  hasPermission,
  isAdminSessionExpired,
  isPrimaryOwnerIdentity,
  redactSensitiveFieldsForLog,
  resolveEffectivePermissions,
  sanitizeAnalyticsForAdmin,
  validateCustomRoleInput,
  validateNewAdminInput,
  type AdminAccountRecord,
  type AdminNotificationPrefRecord,
  type ResolvedAdminContext,
} from './multiAdmin';

describe('Multi-Admin Domain & Security Rules', () => {
  it('defines all 17 permission categories, 7 actions, and 8 preset roles', () => {
    assert.equal(PERMISSION_CATEGORIES.length, 17);
    assert.equal(PERMISSION_ACTIONS.length, 7);
    const presets = getPresetAdminRoles();
    assert.deepEqual(
      presets.map((r) => r.id),
      [...ADMIN_PRESET_ROLE_IDS]
    );
    const ownerRole = presets.find((r) => r.id === 'primary_owner')!;
    assert.equal(ownerRole.isOwnerRole, true);
    assert.equal(countEnabledPermissions(ownerRole.permissions), 17 * 7);
  });

  it('protects Primary Owner from removal, suspension, demotion, permission edit, security change, and ownership transfer', () => {
    const ownerActor: ResolvedAdminContext = {
      isAdmin: true,
      isPrimaryOwner: true,
      adminId: PRIMARY_OWNER_ADMIN_ID,
      userId: PRIMARY_OWNER_USER_ID,
      email: PRIMARY_OWNER_EMAIL,
      name: 'Primary Owner',
      username: 'owner',
      roleId: 'primary_owner',
      roleName: 'Primary Owner Admin',
      status: 'active',
      sessionVersion: 1,
      twoFactorEnabled: false,
      permissions: createEmptyPermissionMatrix(true),
    };

    const fullAccessActor: ResolvedAdminContext = {
      isAdmin: true,
      isPrimaryOwner: false,
      adminId: 'adm-full-1',
      userId: 'usr-full-1',
      email: 'fulladmin@yakaji.test',
      name: 'Full Access Admin',
      username: 'fulladmin',
      roleId: 'full_access_admin',
      roleName: 'Full Access Admin',
      status: 'active',
      sessionVersion: 1,
      twoFactorEnabled: false,
      permissions: getPresetAdminRoles().find((r) => r.id === 'full_access_admin')!.permissions,
    };

    const ownerTarget: AdminAccountRecord = {
      id: PRIMARY_OWNER_ADMIN_ID,
      userId: PRIMARY_OWNER_USER_ID,
      fullName: 'Salim Aminu',
      email: PRIMARY_OWNER_EMAIL,
      phone: '',
      username: 'owner',
      roleId: 'primary_owner',
      roleName: 'Primary Owner Admin',
      isPrimaryOwner: true,
      status: 'active',
      twoFactorEnabled: false,
      sessionVersion: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    const ops = [
      'edit',
      'suspend',
      'reactivate',
      'remove',
      'change_role',
      'change_permissions',
      'change_security',
      'transfer_ownership',
    ] as const;

    for (const op of ops) {
      const byFullAdmin = assertCanManageAdminTarget(fullAccessActor, ownerTarget, op);
      assert.equal(byFullAdmin.ok, false, `Full Access Admin must be blocked from ${op} on Primary Owner`);
      assert.equal(byFullAdmin.statusCode, 403);

      const byOwnerSelf = assertCanManageAdminTarget(ownerActor, ownerTarget, op);
      assert.equal(byOwnerSelf.ok, false, `Primary Owner target cannot undergo ${op}`);
    }

    assert.equal(isPrimaryOwnerIdentity({ email: 'SALIMAMINU103@gmail.com' }), true);
    assert.equal(isPrimaryOwnerIdentity({ email: 'fulladmin@yakaji.test' }), false);

    assert.equal(assertOwnerOnly(fullAccessActor, 'appoint an administrator').ok, false);
    assert.equal(assertOwnerOnly(ownerActor, 'appoint an administrator').ok, true);
  });

  it('prevents privilege escalation when resolving non-owner custom overrides', () => {
    const presets = getPresetAdminRoles();
    const orderRole = presets.find((r) => r.id === 'order_admin')!;

    // Even if customOverrides attempts to grant administrators.delete or administrators.manage, it must be stripped
    const resolved = resolveEffectivePermissions(
      orderRole.permissions,
      {
        administrators: { delete: true, manage: true, create: true, edit: true },
        products: { view: true, edit: true },
      },
      false
    );

    assert.equal(resolved.administrators.delete, false);
    assert.equal(resolved.administrators.manage, false);
    assert.equal(resolved.administrators.create, false);
    assert.equal(resolved.administrators.edit, false);
    assert.equal(resolved.products.view, true);
    assert.equal(resolved.products.edit, true);
    assert.equal(resolved.financial.approve, false);
  });

  it('enforces preset role boundaries (Order Admin cannot access finance; Finance Admin cannot manage settings; Full Access Admin can run ops)', () => {
    const presets = getPresetAdminRoles();
    const mkCtx = (roleId: string): ResolvedAdminContext => {
      const role = presets.find((r) => r.id === roleId)!;
      return {
        isAdmin: true,
        isPrimaryOwner: roleId === 'primary_owner',
        adminId: `adm-${roleId}`,
        userId: `usr-${roleId}`,
        email: `${roleId}@yakaji.test`,
        name: role.name,
        username: roleId,
        roleId,
        roleName: role.name,
        status: 'active',
        sessionVersion: 1,
        twoFactorEnabled: false,
        permissions: resolveEffectivePermissions(role.permissions, null, roleId === 'primary_owner'),
      };
    };

    const full = mkCtx('full_access_admin');
    const order = mkCtx('order_admin');
    const finance = mkCtx('finance_admin');
    const support = mkCtx('support_admin');
    const vendor = mkCtx('vendor_admin');
    const affiliate = mkCtx('affiliate_admin');
    const product = mkCtx('product_content_admin');

    assert.equal(hasPermission(full, 'orders', 'manage'), true);
    assert.equal(hasPermission(full, 'withdrawals', 'approve'), true);
    assert.equal(hasPermission(full, 'settings', 'manage'), false);
    assert.equal(hasPermission(full, 'administrators', 'delete'), false);

    assert.equal(hasPermission(order, 'orders', 'edit'), true);
    assert.equal(hasPermission(order, 'orders', 'approve'), true);
    assert.equal(hasPermission(order, 'financial', 'approve'), false);
    assert.equal(hasPermission(order, 'withdrawals', 'view'), false);
    assert.equal(hasPermission(order, 'settings', 'view'), false);

    assert.equal(hasPermission(finance, 'withdrawals', 'approve'), true);
    assert.equal(hasPermission(finance, 'deposits', 'approve'), true);
    assert.equal(hasPermission(finance, 'financial', 'view'), true);
    assert.equal(hasPermission(finance, 'settings', 'manage'), false);
    assert.equal(hasPermission(finance, 'products', 'delete'), false);

    assert.equal(hasPermission(support, 'support', 'manage'), true);
    assert.equal(hasPermission(support, 'orders', 'view'), true);
    assert.equal(hasPermission(support, 'orders', 'delete'), false);

    assert.equal(hasPermission(vendor, 'vendors', 'approve'), true);
    assert.equal(hasPermission(vendor, 'vendors', 'manage'), true);
    assert.equal(hasPermission(vendor, 'withdrawals', 'approve'), false);

    assert.equal(hasPermission(affiliate, 'affiliates', 'approve'), true);
    assert.equal(hasPermission(affiliate, 'commissions', 'view'), true);

    assert.equal(hasPermission(product, 'products', 'create'), true);
    assert.equal(hasPermission(product, 'marketing', 'create'), true);
    assert.equal(hasPermission(product, 'financial', 'view'), false);
  });

  it('denies all permissions when admin status is suspended or removed', () => {
    const fullPerms = getPresetAdminRoles().find((r) => r.id === 'full_access_admin')!.permissions;
    const suspendedCtx: ResolvedAdminContext = {
      isAdmin: true,
      isPrimaryOwner: false,
      adminId: 'adm-susp',
      userId: 'usr-susp',
      email: 'susp@yakaji.test',
      name: 'Suspended',
      username: 'susp',
      roleId: 'full_access_admin',
      roleName: 'Full Access Admin',
      status: 'suspended',
      sessionVersion: 2,
      twoFactorEnabled: false,
      permissions: fullPerms,
    };

    assert.equal(hasPermission(suspendedCtx, 'orders', 'view'), false);
    assert.equal(hasPermission(suspendedCtx, 'dashboard', 'view'), false);
  });

  it('validates custom role creation (e.g. Regional Marketplace Manager) and new admin input', () => {
    const roleCheck = validateCustomRoleInput({
      name: 'Regional Marketplace Manager',
      description: 'Manages northern region vendors and active orders',
      permissions: {
        vendors: { view: true, approve: true, edit: true },
        orders: { view: true, edit: true },
      },
    });
    assert.equal(roleCheck.valid, true);
    if (roleCheck.valid) {
      assert.equal(roleCheck.data.slug, 'regional-marketplace-manager');
      assert.equal(roleCheck.data.permissions.vendors.approve, true);
      assert.equal(roleCheck.data.permissions.orders.edit, true);
      assert.equal(roleCheck.data.permissions.dashboard.view, true);
      assert.equal(roleCheck.data.permissions.financial.view, false);
    }

    const reservedCheck = validateNewAdminInput({
      fullName: 'Fake Owner',
      email: PRIMARY_OWNER_EMAIL,
      username: 'fakeowner',
      roleId: 'full_access_admin',
    });
    assert.equal(reservedCheck.valid, false);

    const primaryRoleCheck = validateNewAdminInput({
      fullName: 'Second Owner',
      email: 'second@yakaji.test',
      username: 'secondowner',
      roleId: 'primary_owner',
    });
    assert.equal(primaryRoleCheck.valid, false);

    const validInvite = validateNewAdminInput({
      fullName: 'Amina Yusuf',
      email: 'amina@yakaji.test',
      phone: '08012345678',
      username: 'amina.orders',
      roleId: 'order_admin',
      sendInvitation: true,
    });
    assert.equal(validInvite.valid, true);
    if (validInvite.valid) {
      assert.equal(validInvite.data.status, 'invited');
    }
  });

  it('routes admin notifications strictly by owner-configured preferences and permissions', () => {
    const presets = getPresetAdminRoles();
    const ownerCtx: ResolvedAdminContext = {
      isAdmin: true,
      isPrimaryOwner: true,
      adminId: PRIMARY_OWNER_ADMIN_ID,
      userId: PRIMARY_OWNER_USER_ID,
      email: PRIMARY_OWNER_EMAIL,
      name: 'Owner',
      username: 'owner',
      roleId: 'primary_owner',
      roleName: 'Primary Owner Admin',
      status: 'active',
      sessionVersion: 1,
      twoFactorEnabled: false,
      permissions: presets[0].permissions,
    };
    const orderAdminCtx: ResolvedAdminContext = {
      isAdmin: true,
      isPrimaryOwner: false,
      adminId: 'adm-ord',
      userId: 'usr-ord',
      email: 'orders@yakaji.test',
      name: 'Order Admin',
      username: 'orderadmin',
      roleId: 'order_admin',
      roleName: 'Order Management Admin',
      status: 'active',
      sessionVersion: 1,
      twoFactorEnabled: false,
      permissions: presets.find((r) => r.id === 'order_admin')!.permissions,
    };
    const financeAdminCtx: ResolvedAdminContext = {
      isAdmin: true,
      isPrimaryOwner: false,
      adminId: 'adm-fin',
      userId: 'usr-fin',
      email: 'finance@yakaji.test',
      name: 'Finance Admin',
      username: 'financeadmin',
      roleId: 'finance_admin',
      roleName: 'Finance Admin',
      status: 'active',
      sessionVersion: 1,
      twoFactorEnabled: false,
      permissions: presets.find((r) => r.id === 'finance_admin')!.permissions,
    };

    const prefs = new Map<string, AdminNotificationPrefRecord>();
    prefs.set('adm-ord', {
      id: 'adm-ord',
      adminId: 'adm-ord',
      email: orderAdminCtx.email,
      roleName: orderAdminCtx.roleName,
      enabledEvents: {
        ...buildDefaultNotificationEventsForRole(orderAdminCtx.permissions),
        // Even if someone toggled pending_withdrawal on in pref, orderAdmin lacks withdrawals.view
        pending_withdrawal: true,
      },
      updatedAt: '2026-01-01T00:00:00.000Z',
      updatedBy: PRIMARY_OWNER_EMAIL,
    });
    prefs.set('adm-fin', {
      id: 'adm-fin',
      adminId: 'adm-fin',
      email: financeAdminCtx.email,
      roleName: financeAdminCtx.roleName,
      enabledEvents: buildDefaultNotificationEventsForRole(financeAdminCtx.permissions),
      updatedAt: '2026-01-01T00:00:00.000Z',
      updatedBy: PRIMARY_OWNER_EMAIL,
    });

    const newOrderRecipients = computeNotificationRecipientsForEvent(
      'new_order',
      [ownerCtx, orderAdminCtx, financeAdminCtx],
      prefs
    );
    assert.deepEqual(
      newOrderRecipients.map((r) => r.adminId),
      [PRIMARY_OWNER_ADMIN_ID, 'adm-ord', 'adm-fin']
    );

    const withdrawalRecipients = computeNotificationRecipientsForEvent(
      'pending_withdrawal',
      [ownerCtx, orderAdminCtx, financeAdminCtx],
      prefs
    );
    assert.deepEqual(
      withdrawalRecipients.map((r) => r.adminId),
      [PRIMARY_OWNER_ADMIN_ID, 'adm-fin']
    );
  });

  it('redacts sensitive secrets from audit logs, sanitizes financial analytics, and enforces session expiry', () => {
    const sanitizedLog = redactSensitiveFieldsForLog({
      email: 'newadmin@yakaji.test',
      passwordHash: 'scrypt:123:abc',
      tokenHash: 'sha256:xyz',
      nested: { twoFactorSecret: 'BASE32SECRET', roleName: 'Finance Admin' },
    });
    assert.equal(sanitizedLog?.passwordHash, '[REDACTED]');
    assert.equal(sanitizedLog?.tokenHash, '[REDACTED]');
    assert.equal((sanitizedLog?.nested as any)?.twoFactorSecret, '[REDACTED]');
    assert.equal((sanitizedLog?.nested as any)?.roleName, 'Finance Admin');

    const now = 1_700_000_000_000;
    assert.equal(
      isAdminSessionExpired({ issuedAtMs: now - 1000 * 60 * 60, lastActivityMs: now - 1000 * 60, nowMs: now }).expired,
      false
    );
    assert.equal(
      isAdminSessionExpired({ issuedAtMs: now - 1000 * 60 * 60 * 3, lastActivityMs: now - 1000 * 60 * 60 * 3, nowMs: now }).reason,
      'idle_timeout'
    );
    assert.equal(
      isAdminSessionExpired({ issuedAtMs: now - 1000 * 60 * 60 * 13, lastActivityMs: now - 1000, nowMs: now }).reason,
      'max_age'
    );

    const vendorCtx: ResolvedAdminContext = {
      isAdmin: true,
      isPrimaryOwner: false,
      adminId: 'adm-ven',
      userId: 'usr-ven',
      email: 'vendor@yakaji.test',
      name: 'Vendor Admin',
      username: 'vendoradmin',
      roleId: 'vendor_admin',
      roleName: 'Vendor Management Admin',
      status: 'active',
      sessionVersion: 1,
      twoFactorEnabled: false,
      permissions: getPresetAdminRoles().find((r) => r.id === 'vendor_admin')!.permissions,
    };

    const filteredAnalytics = sanitizeAnalyticsForAdmin(
      {
        paidRevenue: 500000,
        monthlyTrend: [{ label: 'Jan', paidRevenue: 500000 }],
        commissionAnalytics: { totalProfit: 40000 },
        reports: { day: { orders: 12, unitsSold: 20, grossSales: 500000, completedEarnings: 400000 } },
        vendorSales: [{ vendorId: 'v1', shopName: 'Shop 1' }],
      },
      vendorCtx
    );
    assert.equal('paidRevenue' in filteredAnalytics, false);
    assert.equal('commissionAnalytics' in filteredAnalytics, false);
    assert.equal((filteredAnalytics.reports as any).day.orders, 12);
    assert.equal('grossSales' in (filteredAnalytics.reports as any).day, false);
  });
});
