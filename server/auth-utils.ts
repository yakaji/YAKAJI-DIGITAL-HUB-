import crypto from 'node:crypto';
import type { Request } from 'express';
import type { AuthUser } from './appdeploy-sdk';

export const SESSION_COOKIE_NAME = 'yakaji_session';
export const SB_ACCESS_COOKIE_NAME = 'yakaji_sb_token';
export const SB_REFRESH_COOKIE_NAME = 'yakaji_sb_refresh';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// Ephemeral fallback secret in RAM only (never hardcoded, never written to disk)
const EPHEMERAL_SESSION_KEY = crypto.randomBytes(32);
const EPHEMERAL_SECRET_COMPARE_KEY = crypto.randomBytes(32);

export function getSessionSecret(): Buffer | string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  const serverSecret = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  if (serverSecret.length >= 16) {
    return crypto.createHmac('sha256', serverSecret).update('yakaji-session-signing-v1').digest();
  }
  return EPHEMERAL_SESSION_KEY;
}

export function hasPersistentSessionSecret(): boolean {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) return true;
  const serverSecret = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  return serverSecret.length >= 16;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  try {
    const expected = Buffer.from(hexDigest, 'hex');
    const actual = crypto.scryptSync(password, salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key)));
  });
  return `scrypt:${salt}:${derived.toString('hex')}`;
}

export async function verifyPasswordAsync(password: string, storedHash: string): Promise<boolean> {
  if (!password || !storedHash) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  try {
    const expected = Buffer.from(hexDigest, 'hex');
    const actual = await new Promise<Buffer>((resolve, reject) => {
      crypto.scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key)));
    });
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function verifyPlainSecret(candidate: string, expectedSecret: string): boolean {
  if (!candidate || !expectedSecret) return false;
  const a = crypto.createHmac('sha256', EPHEMERAL_SECRET_COMPARE_KEY).update(candidate).digest();
  const b = crypto.createHmac('sha256', EPHEMERAL_SECRET_COMPARE_KEY).update(expectedSecret).digest();
  return crypto.timingSafeEqual(a, b);
}

type SessionPayload = AuthUser & {
  iat: number;
  exp: number;
};

export function signSessionToken(
  user: AuthUser,
  ttlSeconds = SESSION_TTL_SECONDS
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    userId: user.userId,
    ...(user.email ? { email: user.email } : {}),
    ...(user.name ? { name: user.name } : {}),
    ...(user.picture ? { picture: user.picture } : {}),
    ...(user.role ? { role: user.role } : {}),
    ...(typeof user.isAdmin === 'boolean' ? { isAdmin: user.isAdmin } : {}),
    ...(typeof user.isPrimaryOwner === 'boolean' ? { isPrimaryOwner: user.isPrimaryOwner } : {}),
    ...(user.adminId ? { adminId: user.adminId } : {}),
    ...(user.adminRoleId ? { adminRoleId: user.adminRoleId } : {}),
    ...(user.adminRoleName ? { adminRoleName: user.adminRoleName } : {}),
    ...(typeof user.sessionVersion === 'number' ? { sessionVersion: user.sessionVersion } : {}),
    ...(typeof user.adminSessionIssuedAt === 'number' ? { adminSessionIssuedAt: user.adminSessionIssuedAt } : {}),
    ...(user.supabaseAuthId ? { supabaseAuthId: user.supabaseAuthId } : {}),
    iat: now,
    exp: now + ttlSeconds,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

export function verifySessionToken(token?: string): AuthUser | undefined {
  if (!token || typeof token !== 'string') return undefined;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return undefined;
  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64 || sigB64.includes('.')) return undefined;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(payloadB64)
      .digest();
    const actualSig = Buffer.from(sigB64, 'base64url');
    if (expectedSig.length !== actualSig.length) return undefined;
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return undefined;

    const jsonStr = Buffer.from(payloadB64, 'base64url').toString('utf-8');
    const parsed = JSON.parse(jsonStr) as Partial<SessionPayload>;
    if (!parsed?.userId || typeof parsed.userId !== 'string') return undefined;
    const now = Math.floor(Date.now() / 1000);
    if (typeof parsed.exp !== 'number' || parsed.exp <= now) return undefined;

    return {
      userId: parsed.userId,
      ...(typeof parsed.email === 'string' ? { email: parsed.email } : {}),
      ...(typeof parsed.name === 'string' ? { name: parsed.name } : {}),
      ...(typeof parsed.picture === 'string' ? { picture: parsed.picture } : {}),
      ...(typeof parsed.role === 'string' ? { role: parsed.role } : {}),
      ...(typeof parsed.isAdmin === 'boolean' ? { isAdmin: parsed.isAdmin } : {}),
      ...(typeof parsed.isPrimaryOwner === 'boolean' ? { isPrimaryOwner: parsed.isPrimaryOwner } : {}),
      ...(typeof parsed.adminId === 'string' ? { adminId: parsed.adminId } : {}),
      ...(typeof parsed.adminRoleId === 'string' ? { adminRoleId: parsed.adminRoleId } : {}),
      ...(typeof parsed.adminRoleName === 'string' ? { adminRoleName: parsed.adminRoleName } : {}),
      ...(typeof parsed.sessionVersion === 'number' ? { sessionVersion: parsed.sessionVersion } : {}),
      ...(typeof parsed.adminSessionIssuedAt === 'number' ? { adminSessionIssuedAt: parsed.adminSessionIssuedAt } : {}),
      ...(typeof parsed.supabaseAuthId === 'string' ? { supabaseAuthId: parsed.supabaseAuthId } : {}),
    };
  } catch {
    return undefined;
  }
}

export function readCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(';');
  for (const part of pairs) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    if (k === name) {
      const val = part.slice(eq + 1).trim();
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return undefined;
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || proto.includes('https');
}

export function buildNamedHttpOnlyCookie(
  name: string,
  value: string,
  req: Request,
  maxAgeSeconds = SESSION_TTL_SECONDS
): string {
  const encoded = encodeURIComponent(value);
  const base = `${name}=${encoded}; Path=/; HttpOnly; Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`;
  if (isHttpsRequest(req)) {
    return `${base}; SameSite=None; Secure; Partitioned`;
  }
  return `${base}; SameSite=Lax`;
}

export function clearNamedHttpOnlyCookie(name: string, req: Request): string {
  const base = `${name}=; Path=/; HttpOnly; Max-Age=0`;
  if (isHttpsRequest(req)) {
    return `${base}; SameSite=None; Secure; Partitioned`;
  }
  return `${base}; SameSite=Lax`;
}

export function buildSessionCookie(token: string, req: Request): string {
  return buildNamedHttpOnlyCookie(SESSION_COOKIE_NAME, token, req, SESSION_TTL_SECONDS);
}

export function clearSessionCookie(req: Request): string {
  return clearNamedHttpOnlyCookie(SESSION_COOKIE_NAME, req);
}

export function isSafeCookieMutation(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const origin = String(req.headers.origin || '').trim();
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return Boolean(hostHeader && originHost === hostHeader);
    } catch {
      return false;
    }
  }
  const referer = String(req.headers.referer || '').trim();
  if (referer) {
    try {
      const refHost = new URL(referer).host.toLowerCase();
      return Boolean(hostHeader && refHost === hostHeader);
    } catch {
      return false;
    }
  }
  return req.headers['x-requested-with'] === 'yakaji-web';
}

export function generateRecoveryToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashRecoveryToken(rawToken: string): string {
  return crypto.createHash('sha256').update(String(rawToken || '').trim()).digest('hex');
}

export function verifyRecoveryTokenHash(rawToken: string, expectedHex: string): boolean {
  const token = String(rawToken || '').trim();
  const expected = String(expectedHex || '').trim();
  if (!token || expected.length !== 64) return false;
  try {
    const actualBuf = Buffer.from(hashRecoveryToken(token), 'hex');
    const expectedBuf = Buffer.from(expected, 'hex');
    return actualBuf.length === 32 && expectedBuf.length === 32 && crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

