import crypto from 'node:crypto';
import type { Request } from 'express';
import {
  db,
  error as sdkError,
  notifications,
  ws,
  type AuthUser,
  type MiddlewareOrHandler,
} from './appdeploy-sdk';
import {
  ADMIN_NOTIFICATION_EVENT_META,
  PRIMARY_OWNER_ADMIN_ID,
  PRIMARY_OWNER_EMAIL,
  PRIMARY_OWNER_USER_ID,
  assertCanManageAdminTarget,
  assertOwnerOnly,
  buildDefaultNotificationEventsForRole,
  computeNotificationRecipientsForEvent,
  createEmptyPermissionMatrix,
  getPresetAdminRoles,
  hasPermission,
  isAdminSessionExpired,
  isPrimaryOwnerIdentity,
  normalizePermissionMatrix,
  redactSensitiveFieldsForLog,
  resolveEffectivePermissions,
  type AdminAccountRecord,
  type AdminActivityLogRecord,
  type AdminInvitationRecord,
  type AdminLoginEventRecord,
  type AdminNotificationEventType,
  type AdminNotificationPrefRecord,
  type AdminRoleRecord,
  type PermissionAction,
  type PermissionCategory,
  type ResolvedAdminContext,
} from '../src/utils/multiAdmin';

export const COLLECTION_ADMIN_ROLES = 'admin_roles';
export const COLLECTION_ADMIN_ACCOUNTS = 'admin_accounts';
export const COLLECTION_ADMIN_INVITATIONS = 'admin_invitations';
export const COLLECTION_ADMIN_ACTIVITY_LOGS = 'admin_activity_logs';
export const COLLECTION_ADMIN_LOGIN_EVENTS = 'admin_login_events';
export const COLLECTION_ADMIN_NOTIFICATION_PREFS = 'admin_notification_prefs';
export const COLLECTION_ADMIN_2FA_CHALLENGES = 'admin_2fa_challenges';

export async function listCollection<T extends { id: string }>(table: string, limit = 1000): Promise<T[]> {
  const res = await db.list<T>(table, { limit });
  return res.items;
}

let seededPromise: Promise<void> | null = null;

export async function ensureMultiAdminBootstrapped(): Promise<void> {
  if (!seededPromise) {
    seededPromise = (async () => {
      const now = new Date().toISOString();
      const presets = getPresetAdminRoles(now);
      const existingRoles = await listCollection<AdminRoleRecord>(COLLECTION_ADMIN_ROLES);
      const byRoleId = new Map(existingRoles.map((r) => [r.id, r]));

      for (const preset of presets) {
        if (!byRoleId.has(preset.id)) {
          await db.tx.add(COLLECTION_ADMIN_ROLES, [preset]).catch(() => {});
        } else if (preset.id === 'primary_owner') {
          const existingOwnerRole = byRoleId.get('primary_owner')!;
          if (!existingOwnerRole.isOwnerRole) {
            await db.tx.update(COLLECTION_ADMIN_ROLES, [{
              id: 'primary_owner',
              record: { isOwnerRole: true, permissions: createEmptyPermissionMatrix(true), updatedAt: now },
            }], { patch: true }).catch(() => {});
          }
        }
      }

      const [existingOwner] = await db.get<AdminAccountRecord>(COLLECTION_ADMIN_ACCOUNTS, [PRIMARY_OWNER_ADMIN_ID], { consistent: true });
      const ownerUsers = await listCollection<Record<string, unknown>>('users', 200);
      const ownerUserRec = ownerUsers.find(
        (u) => u.id === PRIMARY_OWNER_USER_ID || String(u.email || '').trim().toLowerCase() === PRIMARY_OWNER_EMAIL
      );
      const ownerName = String(ownerUserRec?.fullName || 'Yakaji Hub Owner');

      if (!existingOwner) {
        const ownerRecord: AdminAccountRecord = {
          id: PRIMARY_OWNER_ADMIN_ID,
          userId: String(ownerUserRec?.id || PRIMARY_OWNER_USER_ID),
          fullName: ownerName,
          email: PRIMARY_OWNER_EMAIL,
          phone: String(ownerUserRec?.phone || ''),
          username: 'owner',
          roleId: 'primary_owner',
          roleName: 'Primary Owner Admin',
          isPrimaryOwner: true,
          status: 'active',
          twoFactorEnabled: false,
          twoFactorMethod: 'none',
          sessionVersion: 1,
          activatedAt: now,
          lastLoginAt: String(ownerUserRec?.lastLoginAt || now),
          lastActivityAt: now,
          createdAt: String(ownerUserRec?.createdAt || now),
          updatedAt: now,
        };
        await db.tx.add(COLLECTION_ADMIN_ACCOUNTS, [ownerRecord]).catch(() => {});
      } else if (
        existingOwner.status !== 'active' ||
        !existingOwner.isPrimaryOwner ||
        existingOwner.roleId !== 'primary_owner'
      ) {
        // Self-heal if anything ever tampered with Primary Owner metadata
        await db.tx.update(COLLECTION_ADMIN_ACCOUNTS, [{
          id: PRIMARY_OWNER_ADMIN_ID,
          record: {
            email: PRIMARY_OWNER_EMAIL,
            isPrimaryOwner: true,
            roleId: 'primary_owner',
            roleName: 'Primary Owner Admin',
            status: 'active',
            updatedAt: now,
          },
        }], { patch: true }).catch(() => {});
      }

      const [ownerPref] = await db.get<AdminNotificationPrefRecord>(
        COLLECTION_ADMIN_NOTIFICATION_PREFS,
        [PRIMARY_OWNER_ADMIN_ID],
        { consistent: true }
      );
      if (!ownerPref) {
        await db.tx.add(COLLECTION_ADMIN_NOTIFICATION_PREFS, [{
          id: PRIMARY_OWNER_ADMIN_ID,
          adminId: PRIMARY_OWNER_ADMIN_ID,
          email: PRIMARY_OWNER_EMAIL,
          roleName: 'Primary Owner Admin',
          enabledEvents: buildDefaultNotificationEventsForRole(createEmptyPermissionMatrix(true), true),
          updatedAt: now,
          updatedBy: PRIMARY_OWNER_EMAIL,
        }]).catch(() => {});
      }
    })().catch((err) => {
      seededPromise = null;
      throw err;
    });
  }
  await seededPromise;
}

export function resetBootstrapCacheForTests(): void {
  seededPromise = null;
}

export async function findAdminAccountByUserOrEmail(
  userId?: string,
  email?: string
): Promise<AdminAccountRecord | null> {
  await ensureMultiAdminBootstrapped();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanUid = String(userId || '').trim();

  if (cleanEmail === PRIMARY_OWNER_EMAIL || cleanUid === PRIMARY_OWNER_USER_ID) {
    const [owner] = await db.get<AdminAccountRecord>(COLLECTION_ADMIN_ACCOUNTS, [PRIMARY_OWNER_ADMIN_ID], { consistent: true });
    if (owner) return owner;
  }

  const all = await listCollection<AdminAccountRecord>(COLLECTION_ADMIN_ACCOUNTS);
  const matches = all
    .filter(
      (a) =>
        (cleanUid && (a.userId === cleanUid || a.id === cleanUid)) ||
        (cleanEmail && a.email.trim().toLowerCase() === cleanEmail)
    )
    .sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
  return matches.find((a) => a.status !== 'removed') || matches[0] || null;
}

export async function getAllAdminRoles(): Promise<AdminRoleRecord[]> {
  await ensureMultiAdminBootstrapped();
  const roles = await listCollection<AdminRoleRecord>(COLLECTION_ADMIN_ROLES);
  return roles.sort((a, b) => {
    if (a.isOwnerRole) return -1;
    if (b.isOwnerRole) return 1;
    if (a.isSystem !== b.isSystem) return a.isSystem ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export async function getRoleById(roleId: string): Promise<AdminRoleRecord | null> {
  await ensureMultiAdminBootstrapped();
  const [role] = await db.get<AdminRoleRecord>(COLLECTION_ADMIN_ROLES, [roleId], { consistent: true });
  return role || null;
}

export async function resolveAdminContext(user?: AuthUser | null): Promise<ResolvedAdminContext | null> {
  if (!user?.userId && !user?.email) return null;
  await ensureMultiAdminBootstrapped();

  const email = String(user.email || '').trim().toLowerCase();
  const isOwner = isPrimaryOwnerIdentity({ email, userId: user.userId, adminId: user.adminId });

  const adminRec = await findAdminAccountByUserOrEmail(user.userId, email);

  if (isOwner) {
    const permissions = createEmptyPermissionMatrix(true);
    const sessionVersion = adminRec?.sessionVersion ?? 1;
    if (typeof user.sessionVersion === 'number' && user.sessionVersion !== sessionVersion) {
      return null;
    }
    return {
      isAdmin: true,
      isPrimaryOwner: true,
      adminId: adminRec?.id || PRIMARY_OWNER_ADMIN_ID,
      userId: user.userId || PRIMARY_OWNER_USER_ID,
      email: PRIMARY_OWNER_EMAIL,
      name: String(adminRec?.fullName || user.name || 'Primary Owner'),
      username: adminRec?.username || 'owner',
      roleId: 'primary_owner',
      roleName: 'Primary Owner Admin',
      status: 'active',
      sessionVersion,
      twoFactorEnabled: Boolean(adminRec?.twoFactorEnabled),
      permissions,
    };
  }

  if (!adminRec) return null;

  // Immediate session revocation check: if suspended, invited, or removed, deny access immediately
  if (adminRec.status !== 'active') {
    return {
      isAdmin: false,
      isPrimaryOwner: false,
      adminId: adminRec.id,
      userId: adminRec.userId,
      email: adminRec.email,
      name: adminRec.fullName,
      username: adminRec.username,
      roleId: adminRec.roleId,
      roleName: adminRec.roleName,
      status: adminRec.status,
      sessionVersion: adminRec.sessionVersion,
      twoFactorEnabled: Boolean(adminRec.twoFactorEnabled),
      permissions: createEmptyPermissionMatrix(false),
    };
  }

  if (typeof user.sessionVersion === 'number' && user.sessionVersion !== adminRec.sessionVersion) {
    return null;
  }

  if (user.adminSessionIssuedAt) {
    const lastActMs = adminRec.lastActivityAt ? Date.parse(adminRec.lastActivityAt) : undefined;
    const expiry = isAdminSessionExpired({
      issuedAtMs: user.adminSessionIssuedAt,
      lastActivityMs: Number.isFinite(lastActMs) ? lastActMs : undefined,
    });
    if (expiry.expired) {
      return null;
    }
  }

  const role = await getRoleById(adminRec.roleId);
  const rolePerms = role
    ? normalizePermissionMatrix(role.permissions, false)
    : createEmptyPermissionMatrix(false);
  const permissions = resolveEffectivePermissions(rolePerms, adminRec.customPermissions || null, false);

  return {
    isAdmin: true,
    isPrimaryOwner: false,
    adminId: adminRec.id,
    userId: adminRec.userId,
    email: adminRec.email,
    name: adminRec.fullName,
    username: adminRec.username,
    roleId: adminRec.roleId,
    roleName: role?.name || adminRec.roleName,
    status: adminRec.status,
    sessionVersion: adminRec.sessionVersion,
    twoFactorEnabled: Boolean(adminRec.twoFactorEnabled),
    permissions,
  };
}

export async function touchAdminActivityTimestamp(adminId: string): Promise<void> {
  try {
    const [rec] = await db.get<AdminAccountRecord>(COLLECTION_ADMIN_ACCOUNTS, [adminId]);
    if (!rec) return;
    const lastMs = rec.lastActivityAt ? Date.parse(rec.lastActivityAt) : 0;
    if (Date.now() - lastMs < 60_000) return; // throttle DB writes to 1x per minute
    await db.tx.update(COLLECTION_ADMIN_ACCOUNTS, [{
      id: adminId,
      record: { lastActivityAt: new Date().toISOString() },
    }], { patch: true });
  } catch {
    // non-fatal telemetry update
  }
}

export function extractClientIp(req?: Request): string {
  if (!req) return 'unknown';
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  if (fwd) return fwd.slice(0, 64);
  const realIp = String(req.headers['x-real-ip'] || '').trim();
  if (realIp) return realIp.slice(0, 64);
  return String(req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

export function extractSessionInfo(req?: Request): string {
  if (!req) return 'Server session';
  const ua = String(req.headers['user-agent'] || '').trim();
  return ua ? ua.slice(0, 180) : 'Web browser';
}

export function requireAdminPermission(
  category: PermissionCategory,
  action: PermissionAction = 'view',
  options?: { allowAlternative?: Array<{ category: PermissionCategory; action: PermissionAction }> }
): MiddlewareOrHandler {
  return async (ctx) => {
    if (!ctx.user?.userId) {
      return sdkError('Please sign in to continue.', 401);
    }
    const adminCtx = ctx.adminContext || (await resolveAdminContext(ctx.user));
    if (!adminCtx) {
      return sdkError('Your administrator session has expired or been revoked. Please sign in again.', 401);
    }
    if (!adminCtx.isAdmin || adminCtx.status !== 'active') {
      const msg =
        adminCtx.status === 'suspended'
          ? 'Your administrator account is suspended. Contact the Primary Owner.'
          : adminCtx.status === 'removed'
            ? 'This administrator account has been removed.'
            : 'Administrator access denied.';
      return sdkError(msg, 403);
    }
    ctx.adminContext = adminCtx;

    let allowed = hasPermission(adminCtx, category, action);
    if (!allowed && options?.allowAlternative?.length) {
      allowed = options.allowAlternative.some((alt) =>
        hasPermission(adminCtx, alt.category, alt.action)
      );
    }
    if (!allowed) {
      return sdkError(
        `Permission denied: your role (${adminCtx.roleName}) does not have ${action.toUpperCase()} permission for ${category}.`,
        403
      );
    }

    if (!adminCtx.isPrimaryOwner || adminCtx.adminId) {
      void touchAdminActivityTimestamp(adminCtx.adminId);
    }
  };
}

export function requirePrimaryOwner(actionDescription = 'access owner-only controls'): MiddlewareOrHandler {
  return async (ctx) => {
    if (!ctx.user?.userId) {
      return sdkError('Please sign in to continue.', 401);
    }
    const adminCtx = ctx.adminContext || (await resolveAdminContext(ctx.user));
    if (!adminCtx) {
      return sdkError('Your session has expired. Please sign in again.', 401);
    }
    ctx.adminContext = adminCtx;
    const guard = assertOwnerOnly(adminCtx, actionDescription);
    if (!guard.ok) {
      return sdkError(guard.error, guard.statusCode);
    }
  };
}

export async function recordAdminActivity(params: {
  actor: ResolvedAdminContext | AuthUser;
  actionPerformed: string;
  category: AdminActivityLogRecord['category'];
  targetType: string;
  targetId: string;
  summary: string;
  previousState?: unknown;
  updatedState?: unknown;
  req?: Request;
}): Promise<AdminActivityLogRecord> {
  const isResolved = 'adminId' in params.actor && 'roleName' in params.actor;
  const resolved = isResolved
    ? (params.actor as ResolvedAdminContext)
    : (await resolveAdminContext(params.actor as AuthUser));

  const logEntry: AdminActivityLogRecord = {
    id: `alog-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
    adminId: resolved?.adminId || params.actor.userId || 'unknown',
    adminUserId: resolved?.userId || params.actor.userId || 'unknown',
    adminName: resolved?.name || params.actor.name || 'Administrator',
    adminEmail: resolved?.email || String(params.actor.email || ''),
    roleName: resolved?.roleName || 'Administrator',
    isPrimaryOwner: Boolean(resolved?.isPrimaryOwner),
    actionPerformed: params.actionPerformed,
    category: params.category,
    targetType: params.targetType,
    targetId: String(params.targetId || ''),
    summary: params.summary.slice(0, 400),
    previousState: redactSensitiveFieldsForLog(params.previousState),
    updatedState: redactSensitiveFieldsForLog(params.updatedState),
    ipAddress: extractClientIp(params.req),
    sessionInfo: extractSessionInfo(params.req),
    accountStatus: resolved?.status || 'active',
    createdAt: new Date().toISOString(),
  };

  await db.tx.add(COLLECTION_ADMIN_ACTIVITY_LOGS, [logEntry]).catch((err) => {
    console.error('Failed to record admin activity log:', err);
  });
  return logEntry;
}

export async function recordAdminLoginEvent(params: {
  adminId: string;
  email: string;
  adminName: string;
  roleName: string;
  outcome: AdminLoginEventRecord['outcome'];
  reason?: string;
  req?: Request;
}): Promise<void> {
  const evt: AdminLoginEventRecord = {
    id: `ale-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
    adminId: params.adminId,
    email: params.email.trim().toLowerCase(),
    adminName: params.adminName,
    roleName: params.roleName,
    outcome: params.outcome,
    reason: params.reason,
    ipAddress: extractClientIp(params.req),
    userAgent: extractSessionInfo(params.req),
    createdAt: new Date().toISOString(),
  };
  await db.tx.add(COLLECTION_ADMIN_LOGIN_EVENTS, [evt]).catch(() => {});
}

export async function getAllActiveResolvedAdmins(): Promise<ResolvedAdminContext[]> {
  await ensureMultiAdminBootstrapped();
  const [accounts, roles] = await Promise.all([
    listCollection<AdminAccountRecord>(COLLECTION_ADMIN_ACCOUNTS),
    getAllAdminRoles(),
  ]);
  const roleMap = new Map(roles.map((r) => [r.id, r]));

  const resolvedList: ResolvedAdminContext[] = [];
  for (const acc of accounts) {
    if (acc.status !== 'active') continue;
    const isOwner = isPrimaryOwnerIdentity(acc);
    const role = roleMap.get(acc.roleId);
    const perms = resolveEffectivePermissions(
      role ? normalizePermissionMatrix(role.permissions, false) : createEmptyPermissionMatrix(false),
      acc.customPermissions || null,
      isOwner
    );
    resolvedList.push({
      isAdmin: true,
      isPrimaryOwner: isOwner,
      adminId: acc.id,
      userId: acc.userId,
      email: acc.email,
      name: acc.fullName,
      username: acc.username,
      roleId: isOwner ? 'primary_owner' : acc.roleId,
      roleName: isOwner ? 'Primary Owner Admin' : role?.name || acc.roleName,
      status: acc.status,
      sessionVersion: acc.sessionVersion,
      twoFactorEnabled: Boolean(acc.twoFactorEnabled),
      permissions: perms,
    });
  }
  return resolvedList;
}

export async function notifyAdminsForEvent(params: {
  eventType: AdminNotificationEventType;
  title: string;
  body: string;
  link?: string;
  meta?: Record<string, unknown>;
}): Promise<number> {
  try {
    const [admins, prefs] = await Promise.all([
      getAllActiveResolvedAdmins(),
      listCollection<AdminNotificationPrefRecord>(COLLECTION_ADMIN_NOTIFICATION_PREFS),
    ]);
    const prefMap = new Map(prefs.map((p) => [p.adminId || p.id, p]));
    const recipients = computeNotificationRecipientsForEvent(params.eventType, admins, prefMap);

    let sent = 0;
    const now = new Date().toISOString();
    const { items: subscriptionRows } = await db
      .list<Record<string, unknown>>('entity_subscriptions', { limit: 1000 })
      .catch(() => ({ items: [] as Array<Record<string, unknown>> }));
    for (const recipient of recipients) {
      const targetLink = params.link || '/?view=admin';
      const notifId = `notif-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
      const title = params.title.slice(0, 120);
      const message = params.body.slice(0, 500);
      await db.tx.add('user_notifications', [{
        id: notifId,
        userId: recipient.userId,
        title,
        message,
        kind: params.eventType,
        link: targetLink,
        ...(params.meta || {}),
        eventType: params.eventType,
        adminId: recipient.adminId,
        read: false,
        pushStatus: 'sent',
        createdAt: now,
      }]).catch(() => {});
      const wsTargets = [
        ...new Set(
          subscriptionRows
            .filter((row) => row.entity_type === 'user_notifications' && row.entity_id === recipient.userId)
            .map((row) => String(row.connection_id || ''))
            .filter(Boolean)
        ),
      ];
      if (wsTargets.length) {
        await ws.send(wsTargets, {
          v: 1,
          type: 'entity.update',
          payload: {
            entity_type: 'user_notifications',
            entity_id: recipient.userId,
            data: { id: notifId, title, message: params.body.slice(0, 220), kind: params.eventType, link: targetLink, createdAt: now },
          },
        }).catch(() => {});
      }
      await notifications.send({
        userIds: [recipient.userId],
        notification: {
          title,
          body: params.body.slice(0, 180),
          url: targetLink,
        },
        data: {
          kind: params.eventType,
          link: targetLink,
          notificationId: notifId,
        },
      }).catch(() => {});
      sent++;
    }
    return sent;
  } catch (err) {
    console.error('notifyAdminsForEvent failed:', err);
    return 0;
  }
}

// =========================================================================
// INVITATION TOKEN & 2FA CRYPTO HELPERS (Node crypto only, zero external deps)
// =========================================================================
export function generateInviteToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = hashInviteToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash('sha256').update(String(rawToken || '').trim()).digest('hex');
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateTotpSecret(): string {
  const bytes = crypto.randomBytes(20);
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(base32: string): Buffer {
  const cleaned = base32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpCode(secret: string, timeStepOffset = 0, nowMs = Date.now()): string {
  const key = decodeBase32(secret);
  const counter = Math.floor(nowMs / 1000 / 30) + timeStepOffset;
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binCode % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secret: string, candidateCode: string, nowMs = Date.now()): boolean {
  const cleaned = String(candidateCode || '').trim();
  if (!/^\d{6}$/.test(cleaned) || !secret) return false;
  for (const offset of [-1, 0, 1]) {
    const expected = generateTotpCode(secret, offset, nowMs);
    if (
      crypto.timingSafeEqual(
        Buffer.from(cleaned, 'utf-8'),
        Buffer.from(expected, 'utf-8')
      )
    ) {
      return true;
    }
  }
  return false;
}

export function buildTotpOtpAuthUri(email: string, secret: string): string {
  const label = encodeURIComponent(`Yakaji Digital Hub:${email}`);
  const issuer = encodeURIComponent('Yakaji Digital Hub');
  return `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}

export async function createAdmin2FAChallenge(params: {
  adminAccount: AdminAccountRecord;
  method: 'totp' | 'email_otp';
}): Promise<{ challengeId: string; codeForEmail?: string }> {
  const challengeId = `2fa-${Date.now()}-${crypto.randomUUID().slice(0, 10)}`;
  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = crypto
    .createHash('sha256')
    .update(`${params.adminAccount.email.toLowerCase()}:${code}`)
    .digest('hex');
  await db.tx.add(COLLECTION_ADMIN_2FA_CHALLENGES, [{
    id: challengeId,
    adminId: params.adminAccount.id,
    userId: params.adminAccount.userId,
    email: params.adminAccount.email.toLowerCase(),
    method: params.method,
    codeHash: params.method === 'email_otp' ? codeHash : '',
    attempts: 0,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    usedAt: null,
    createdAt: new Date().toISOString(),
  }]);
  return {
    challengeId,
    ...(params.method === 'email_otp' ? { codeForEmail: code } : {}),
  };
}

export async function verifyAdmin2FAChallenge(
  challengeId: string,
  code: string
): Promise<{ ok: true; adminAccount: AdminAccountRecord } | { ok: false; error: string; statusCode?: number }> {
  const cleanCode = String(code || '').trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, error: 'Enter the 6-digit security verification code.', statusCode: 400 };
  }
  const [challenge] = await db.get<Record<string, unknown>>(COLLECTION_ADMIN_2FA_CHALLENGES, [challengeId], { consistent: true });
  if (!challenge || challenge.usedAt) {
    return { ok: false, error: '2FA verification challenge is invalid or already used.', statusCode: 400 };
  }
  if (Date.parse(String(challenge.expiresAt || '')) <= Date.now()) {
    return { ok: false, error: 'Verification code expired. Please sign in again.', statusCode: 400 };
  }
  const attempts = Number(challenge.attempts || 0);
  if (attempts >= 5) {
    return { ok: false, error: 'Too many failed 2FA attempts. Please sign in again.', statusCode: 429 };
  }

  const [adminAccount] = await db.get<AdminAccountRecord>(COLLECTION_ADMIN_ACCOUNTS, [String(challenge.adminId || '')], { consistent: true });
  if (!adminAccount || adminAccount.status !== 'active') {
    return { ok: false, error: 'Administrator account is no longer active.', statusCode: 403 };
  }

  let matched = false;
  if (challenge.method === 'totp') {
    const secret = String((adminAccount as unknown as Record<string, unknown>).twoFactorSecret || '');
    matched = verifyTotpCode(secret, cleanCode);
  } else {
    const expectedHash = String(challenge.codeHash || '');
    const actualHash = crypto
      .createHash('sha256')
      .update(`${adminAccount.email.toLowerCase()}:${cleanCode}`)
      .digest('hex');
    const a = Buffer.from(expectedHash, 'hex');
    const b = Buffer.from(actualHash, 'hex');
    matched = a.length === 32 && b.length === 32 && crypto.timingSafeEqual(a, b);
  }

  if (!matched) {
    await db.tx.update(COLLECTION_ADMIN_2FA_CHALLENGES, [{
      id: challengeId,
      record: { attempts: attempts + 1 },
    }], { patch: true });
    return { ok: false, error: 'Invalid 6-digit verification code.', statusCode: 401 };
  }

  await db.tx.update(COLLECTION_ADMIN_2FA_CHALLENGES, [{
    id: challengeId,
    record: { usedAt: new Date().toISOString() },
  }], { patch: true });

  return { ok: true, adminAccount };
}

export {
  ADMIN_NOTIFICATION_EVENT_META,
  assertCanManageAdminTarget,
  assertOwnerOnly,
  buildDefaultNotificationEventsForRole,
  hasPermission,
  isPrimaryOwnerIdentity,
};
