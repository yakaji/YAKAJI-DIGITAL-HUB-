import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApiExpressApp } from './express-app';
import { db } from './appdeploy-sdk';
import { signSessionToken } from './auth-utils';
import {
  COLLECTION_ADMIN_ACCOUNTS,
  COLLECTION_ADMIN_ROLES,
  COLLECTION_ADMIN_INVITATIONS,
  COLLECTION_ADMIN_ACTIVITY_LOGS,
  generateTotpCode,
  resetBootstrapCacheForTests,
} from './multi-admin';
import { PRIMARY_OWNER_ADMIN_ID, PRIMARY_OWNER_EMAIL, PRIMARY_OWNER_USER_ID } from '../src/utils/multiAdmin';

async function startTestServer() {
  const app = createApiExpressApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;
  return { server, baseUrl };
}

async function apiCall(
  baseUrl: string,
  method: string,
  path: string,
  opts?: { token?: string; body?: unknown }
) {
  const headers: Record<string, string> = {
    'X-Requested-With': 'yakaji-web',
  };
  if (opts?.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts?.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let json: any = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  return { status: res.status, data: json };
}

function createOwnerToken(sessionVersion = 1): string {
  return signSessionToken({
    userId: PRIMARY_OWNER_USER_ID,
    email: PRIMARY_OWNER_EMAIL,
    name: 'Yakaji Hub Owner',
    role: 'admin',
    isAdmin: true,
    isPrimaryOwner: true,
    adminId: PRIMARY_OWNER_ADMIN_ID,
    adminRoleId: 'primary_owner',
    adminRoleName: 'Primary Owner Admin',
    sessionVersion,
    adminSessionIssuedAt: Date.now(),
  });
}

test('Multi-Admin API: Owner protection, invitations, RBAC isolation, custom roles, revocation, audit logs, and 2FA', async () => {
  resetBootstrapCacheForTests();
  const { server, baseUrl } = await startTestServer();

  try {
    const ownerToken = createOwnerToken(1);

    // 1. Primary Owner profile & overview load properly
    const meRes = await apiCall(baseUrl, 'GET', '/api/admin/multi/me', { token: ownerToken });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.adminProfile?.isPrimaryOwner, true);
    assert.equal(meRes.data.adminProfile?.roleId, 'primary_owner');

    const overviewRes = await apiCall(baseUrl, 'GET', '/api/admin/multi/overview', { token: ownerToken });
    assert.equal(overviewRes.status, 200);
    assert.ok(overviewRes.data.metrics.totalRoles >= 8);

    // 2. Appoint a Full Access Admin with direct password & test owner protection
    const fullAdminEmail = `full.admin.${Date.now()}@yakajihub.test`;
    const createFullRes = await apiCall(baseUrl, 'POST', '/api/admin/multi/admins', {
      token: ownerToken,
      body: {
        fullName: 'Full Access Admin',
        email: fullAdminEmail,
        phone: '+2348011112222',
        username: `fulladmin_${Date.now()}`,
        roleId: 'full_access_admin',
        status: 'active',
        sendInvitation: false,
        password: 'StrongPassword#2026',
      },
    });
    assert.equal(createFullRes.status, 201);
    const fullAdminId = createFullRes.data.administrator.id;

    // Sign in as Full Access Admin
    const fullLogin = await apiCall(baseUrl, 'POST', '/api/auth/login', {
      body: { email: fullAdminEmail, password: 'StrongPassword#2026' },
    });
    assert.equal(fullLogin.status, 200);
    const fullToken = fullLogin.data.token;
    assert.ok(fullToken);
    assert.equal(fullLogin.data.user.isPrimaryOwner, false);

    // Full Access Admin is blocked (403) from viewing/mutating admin management or Primary Owner
    const fullTryAdmins = await apiCall(baseUrl, 'GET', '/api/admin/multi/admins', { token: fullToken });
    assert.equal(fullTryAdmins.status, 403);

    const fullTrySuspendOwner = await apiCall(
      baseUrl,
      'POST',
      `/api/admin/multi/admins/${PRIMARY_OWNER_ADMIN_ID}/suspend`,
      { token: fullToken, body: { reason: 'Attempted takeover' } }
    );
    assert.equal(fullTrySuspendOwner.status, 403);

    const fullTryRemoveOwner = await apiCall(
      baseUrl,
      'DELETE',
      `/api/admin/multi/admins/${PRIMARY_OWNER_ADMIN_ID}`,
      { token: fullToken }
    );
    assert.equal(fullTryRemoveOwner.status, 403);

    // Even Owner cannot suspend or remove themselves
    const ownerSelfSuspend = await apiCall(
      baseUrl,
      'POST',
      `/api/admin/multi/admins/${PRIMARY_OWNER_ADMIN_ID}/suspend`,
      { token: ownerToken, body: {} }
    );
    assert.equal(ownerSelfSuspend.status, 403);

    // 3. Appoint Order Management Admin via Invitation link -> Verify -> Accept -> Login -> RBAC isolation
    const orderAdminEmail = `orders.admin.${Date.now()}@yakajihub.test`;
    const inviteRes = await apiCall(baseUrl, 'POST', '/api/admin/multi/admins', {
      token: ownerToken,
      body: {
        fullName: 'Aisha Order Desk',
        email: orderAdminEmail,
        phone: '+2348022223333',
        username: `aisha_orders_${Date.now()}`,
        roleId: 'order_admin',
        status: 'invited',
        sendInvitation: true,
      },
    });
    assert.equal(inviteRes.status, 201);
    assert.ok(inviteRes.data.inviteLink);
    const inviteUrl = new URL(inviteRes.data.inviteLink);
    const rawToken = inviteUrl.searchParams.get('token') || '';
    assert.ok(rawToken.length > 10);

    // Verify invite token publicly
    const verifyInvite = await apiCall(
      baseUrl,
      'GET',
      `/api/admin-invites/verify?token=${encodeURIComponent(rawToken)}`
    );
    assert.equal(verifyInvite.status, 200);
    assert.equal(verifyInvite.data.valid, true);
    assert.equal(verifyInvite.data.invitation.email, orderAdminEmail);

    // Accept invitation & set password
    const acceptInvite = await apiCall(baseUrl, 'POST', '/api/admin-invites/accept', {
      body: {
        token: rawToken,
        password: 'OrderDeskPass#2026',
        confirmPassword: 'OrderDeskPass#2026',
      },
    });
    assert.equal(acceptInvite.status, 201);
    assert.equal(acceptInvite.data.user?.isAdmin, true);
    assert.ok(acceptInvite.data.adminProfile);
    const orderToken = acceptInvite.data.token;
    const orderAdminId = inviteRes.data.administrator.id;

    // Seed an order and test Order Admin RBAC: allowed orders, blocked financial/settings
    await db.tx.add('orders', [{
      id: 'ord-rbac-test-1',
      orderNumber: 'YDH-9001',
      customerName: 'Test Buyer',
      email: 'buyer@test.com',
      phone: '+2348099999999',
      address: 'Kano',
      items: [{ productId: 'prod-ai-masterclass', name: 'Course', price: 12000, quantity: 1 }],
      total: 12000,
      paymentMethod: 'Bank transfer',
      paymentStatus: 'pending',
      status: 'New',
      createdAt: new Date().toISOString(),
    }]);

    const orderListRes = await apiCall(baseUrl, 'GET', '/api/admin/orders', { token: orderToken });
    assert.equal(orderListRes.status, 200);
    assert.ok(Array.isArray(orderListRes.data.orders));

    const orderStatusRes = await apiCall(baseUrl, 'PUT', '/api/admin/orders/ord-rbac-test-1', {
      token: orderToken,
      body: { status: 'Confirmed' },
    });
    assert.equal(orderStatusRes.status, 200);

    // Order admin CANNOT confirm payment or read settings or read withdrawals
    const orderTryPay = await apiCall(baseUrl, 'PUT', '/api/admin/orders/ord-rbac-test-1/payment', {
      token: orderToken,
      body: {},
    });
    assert.equal(orderTryPay.status, 403);

    const orderTrySettings = await apiCall(baseUrl, 'GET', '/api/admin/settings', { token: orderToken });
    assert.equal(orderTrySettings.status, 403);

    const orderTryWithdrawals = await apiCall(baseUrl, 'GET', '/api/admin/withdrawals', { token: orderToken });
    assert.equal(orderTryWithdrawals.status, 403);

    // 4. Custom Role: Regional Marketplace Manager
    const customRoleRes = await apiCall(baseUrl, 'POST', '/api/admin/multi/roles', {
      token: ownerToken,
      body: {
        name: `Regional Marketplace Manager ${Date.now()}`,
        description: 'Can view analytics and manage vendors & deposits, but not settings.',
        permissions: {
          dashboard: { view: true },
          vendors: { view: true, approve: true, edit: true },
          deposits: { view: true, approve: true },
          analytics: { view: true },
        },
      },
    });
    assert.equal(customRoleRes.status, 201);
    const customRoleId = customRoleRes.data.role.id;

    // Reassign Full Access Admin to the custom role
    const reassignRes = await apiCall(baseUrl, 'PUT', `/api/admin/multi/admins/${fullAdminId}`, {
      token: ownerToken,
      body: { roleId: customRoleId },
    });
    assert.equal(reassignRes.status, 200);

    // Old fullToken has stale sessionVersion (since role update incremented sessionVersion) -> rejected 401
    const staleRes = await apiCall(baseUrl, 'GET', '/api/admin/vendors', { token: fullToken });
    assert.equal(staleRes.status, 401);

    // Re-login with updated custom role
    const customLogin = await apiCall(baseUrl, 'POST', '/api/auth/login', {
      body: { email: fullAdminEmail, password: 'StrongPassword#2026' },
    });
    assert.equal(customLogin.status, 200);
    const customToken = customLogin.data.token;

    // Can access vendors & wallet topups, blocked from orders & settings
    assert.equal((await apiCall(baseUrl, 'GET', '/api/admin/vendors', { token: customToken })).status, 200);
    assert.equal((await apiCall(baseUrl, 'GET', '/api/admin/wallet-topups', { token: customToken })).status, 200);
    assert.equal((await apiCall(baseUrl, 'GET', '/api/admin/orders', { token: customToken })).status, 403);

    // 5. Immediate Session Revocation on Suspend & Reactivate
    const suspendRes = await apiCall(baseUrl, 'POST', `/api/admin/multi/admins/${orderAdminId}/suspend`, {
      token: ownerToken,
      body: { reason: 'Temporary shift suspension' },
    });
    assert.equal(suspendRes.status, 200);

    // Previously valid orderToken is rejected immediately
    const afterSuspendCall = await apiCall(baseUrl, 'GET', '/api/admin/orders', { token: orderToken });
    assert.equal(afterSuspendCall.status, 403);

    // Suspended admin cannot log in
    const suspendedLogin = await apiCall(baseUrl, 'POST', '/api/auth/login', {
      body: { email: orderAdminEmail, password: 'OrderDeskPass#2026' },
    });
    assert.equal(suspendedLogin.status, 403);

    // Reactivate allows login again
    const reactivateRes = await apiCall(baseUrl, 'POST', `/api/admin/multi/admins/${orderAdminId}/reactivate`, {
      token: ownerToken,
      body: {},
    });
    assert.equal(reactivateRes.status, 200);

    const reactivatedLogin = await apiCall(baseUrl, 'POST', '/api/auth/login', {
      body: { email: orderAdminEmail, password: 'OrderDeskPass#2026' },
    });
    assert.equal(reactivatedLogin.status, 200);

    // 6. Audit logs recorded & strictly immutable
    const logsRes = await apiCall(baseUrl, 'GET', '/api/admin/multi/activity-logs', { token: ownerToken });
    assert.equal(logsRes.status, 200);
    assert.ok(logsRes.data.logs.length >= 4);
    const firstLogId = logsRes.data.logs[0].id;

    const delLogRes = await apiCall(baseUrl, 'DELETE', `/api/admin/multi/activity-logs/${firstLogId}`, {
      token: ownerToken,
    });
    assert.equal(delLogRes.status, 403);

    const putLogRes = await apiCall(baseUrl, 'PUT', `/api/admin/multi/activity-logs/${firstLogId}`, {
      token: ownerToken,
      body: { summary: 'Tampered' },
    });
    assert.equal(putLogRes.status, 403);

    // 7. Two-Factor Authentication (TOTP setup, enable, challenge on login, verify)
    const freshOrderToken = reactivatedLogin.data.token;
    const setup2fa = await apiCall(baseUrl, 'POST', '/api/admin/multi/2fa/setup', {
      token: freshOrderToken,
      body: { method: 'totp' },
    });
    assert.equal(setup2fa.status, 200);
    const totpSecret = setup2fa.data.secret;
    assert.ok(totpSecret);

    const validCode = generateTotpCode(totpSecret);
    const enable2fa = await apiCall(baseUrl, 'POST', '/api/admin/multi/2fa/enable', {
      token: freshOrderToken,
      body: { method: 'totp', code: validCode },
    });
    assert.equal(enable2fa.status, 200);
    assert.equal(enable2fa.data.twoFactorEnabled, true);

    const challengeLogin = await apiCall(baseUrl, 'POST', '/api/auth/login', {
      body: { email: orderAdminEmail, password: 'OrderDeskPass#2026' },
    });
    assert.equal(challengeLogin.status, 200);
    assert.equal(challengeLogin.data.requiresTwoFactor, true);
    assert.ok(challengeLogin.data.challengeId);

    const verify2faRes = await apiCall(baseUrl, 'POST', '/api/auth/2fa/verify', {
      body: {
        challengeId: challengeLogin.data.challengeId,
        code: generateTotpCode(totpSecret),
      },
    });
    assert.equal(verify2faRes.status, 200);
    assert.ok(verify2faRes.data.token);
    assert.equal(verify2faRes.data.user.isAdmin, true);

    // 8. Admin account removal revokes access permanently and removes them from active directory
    const removeRes = await apiCall(baseUrl, 'DELETE', `/api/admin/multi/admins/${orderAdminId}`, {
      token: ownerToken,
    });
    assert.equal(removeRes.status, 200);
    const removedLogin = await apiCall(baseUrl, 'POST', '/api/auth/login', {
      body: { email: orderAdminEmail, password: 'OrderDeskPass#2026' },
    });
    assert.equal(removedLogin.status, 403);

    const afterRemoveList = await apiCall(baseUrl, 'GET', '/api/admin/multi/admins', { token: ownerToken });
    assert.equal(afterRemoveList.status, 200);
    assert.equal(
      (afterRemoveList.data.administrators || []).some((a: any) => a.id === orderAdminId),
      false
    );
    assert.equal(
      (afterRemoveList.data.removedAdministrators || []).some((a: any) => a.id === orderAdminId),
      true
    );

    // Re-appointing a previously removed email works cleanly and allows login
    const reappointRes = await apiCall(baseUrl, 'POST', '/api/admin/multi/admins', {
      token: ownerToken,
      body: {
        fullName: 'Aisha Reappointed',
        email: orderAdminEmail,
        phone: '+2348022223333',
        username: `aisha_re_${Date.now()}`,
        roleId: 'order_admin',
        status: 'active',
        sendInvitation: false,
        password: 'NewOrderPass#2026',
      },
    });
    assert.equal(reappointRes.status, 201);
    const reappointedLogin = await apiCall(baseUrl, 'POST', '/api/auth/login', {
      body: { email: orderAdminEmail, password: 'NewOrderPass#2026' },
    });
    assert.equal(reappointedLogin.status, 200);
    assert.equal(reappointedLogin.data.user.isAdmin, true);

    // Sanity check collections exist
    const accountsList = await db.list(COLLECTION_ADMIN_ACCOUNTS, { limit: 20 });
    const rolesList = await db.list(COLLECTION_ADMIN_ROLES, { limit: 20 });
    const invList = await db.list(COLLECTION_ADMIN_INVITATIONS, { limit: 20 });
    const logList = await db.list(COLLECTION_ADMIN_ACTIVITY_LOGS, { limit: 20 });
    assert.ok(accountsList.items.length >= 3);
    assert.ok(rolesList.items.length >= 9);
    assert.ok(invList.items.length >= 1);
    assert.ok(logList.items.length >= 5);
  } finally {
    try {
      const [accs, roles, invs, logs, logins, prefs, usrs] = await Promise.all([
        db.list<any>(COLLECTION_ADMIN_ACCOUNTS, { limit: 1000 }),
        db.list<any>(COLLECTION_ADMIN_ROLES, { limit: 1000 }),
        db.list<any>(COLLECTION_ADMIN_INVITATIONS, { limit: 1000 }),
        db.list<any>(COLLECTION_ADMIN_ACTIVITY_LOGS, { limit: 1000 }),
        db.list<any>('admin_login_events', { limit: 1000 }),
        db.list<any>('admin_notification_prefs', { limit: 1000 }),
        db.list<any>('users', { limit: 1000 }),
      ]);
      const delAccIds = accs.items
        .filter((a) => !a.isPrimaryOwner && String(a.email || '').endsWith('@yakajihub.test'))
        .map((a) => a.id);
      const delRoleIds = roles.items
        .filter((r) => !r.isSystem && String(r.name || '').startsWith('Regional Marketplace Manager'))
        .map((r) => r.id);
      const delInvIds = invs.items
        .filter((i) => String(i.email || '').endsWith('@yakajihub.test'))
        .map((i) => i.id);
      const delLogIds = logs.items
        .filter((l) => {
          const text = JSON.stringify(l);
          return text.includes('@yakajihub.test') || text.includes('ord-rbac-test-1') || text.includes('Regional Marketplace Manager');
        })
        .map((l) => l.id);
      const delLoginIds = logins.items
        .filter((e) => String(e.email || '').endsWith('@yakajihub.test'))
        .map((e) => e.id);
      const delPrefIds = prefs.items
        .filter((p) => p.id !== PRIMARY_OWNER_ADMIN_ID && delAccIds.includes(p.id))
        .map((p) => p.id);
      const delUserIds = usrs.items
        .filter((u) => String(u.email || '').endsWith('@yakajihub.test'))
        .map((u) => u.id);

      if (delAccIds.length) await db.delete(COLLECTION_ADMIN_ACCOUNTS, delAccIds);
      if (delRoleIds.length) await db.delete(COLLECTION_ADMIN_ROLES, delRoleIds);
      if (delInvIds.length) await db.delete(COLLECTION_ADMIN_INVITATIONS, delInvIds);
      if (delLogIds.length) await db.delete(COLLECTION_ADMIN_ACTIVITY_LOGS, delLogIds);
      if (delLoginIds.length) await db.delete('admin_login_events', delLoginIds);
      if (delPrefIds.length) await db.delete('admin_notification_prefs', delPrefIds);
      if (delUserIds.length) await db.delete('users', delUserIds);
      await db.delete('orders', ['ord-rbac-test-1']).catch(() => {});
    } catch {
      // ignore test cleanup error
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
