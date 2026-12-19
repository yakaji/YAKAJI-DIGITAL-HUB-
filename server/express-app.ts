import express, { type Express } from 'express';
import { handler } from '../index';
import { getStoredMedia, db, type RouteContext } from './appdeploy-sdk';
import {
  SB_ACCESS_COOKIE_NAME,
  SB_REFRESH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  buildNamedHttpOnlyCookie,
  buildSessionCookie,
  isSafeCookieMutation,
  readCookieValue,
  signSessionToken,
  verifySessionToken,
} from './auth-utils';
import {
  refreshSupabaseAccessToken,
  verifySupabaseUserToken,
} from './supabase-store';

function compileRoutePattern(pattern: string) {
  const [method, rawPath] = pattern.split(' ');
  const paramNames: string[] = [];
  const regexStr =
    '^' +
    rawPath
      .split('/')
      .map((segment) => {
        if (segment.startsWith(':')) {
          paramNames.push(segment.slice(1));
          return '([^/]+)';
        }
        return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      })
      .join('/') +
    '/?$';
  return {
    method: method.toUpperCase(),
    regex: new RegExp(regexStr),
    paramNames,
    stack: handler[pattern],
  };
}

const compiledRoutes = Object.keys(handler).map(compileRoutePattern);

export function createApiExpressApp(): Express {
  const app = express();

  app.use(
    express.json({
      limit: '60mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '60mb' }));

  // Normalize Netlify Function prefix when invoked via /.netlify/functions/api/*
  app.use((req, _res, next) => {
    if (req.url.startsWith('/.netlify/functions/api')) {
      const stripped = req.url.slice('/.netlify/functions/api'.length);
      req.url = stripped.startsWith('/') ? stripped : `/${stripped}`;
    }
    next();
  });

  // Serve uploaded media stored via storage.write (excluding private KYC documents and digital deliverables)
  app.use('/_storage', async (req, res) => {
    const rawKey = decodeURIComponent(req.path.replace(/^\/+/, ''));
    if (
      !rawKey ||
      rawKey.startsWith('vendor-kyc/') ||
      rawKey.includes('/vendor-kyc/') ||
      rawKey.startsWith('digital-assets/') ||
      rawKey.includes('/digital-assets/')
    ) {
      res.status(403).json({
        error: 'Protected assets require authorized purchase or authenticated access.',
        message: 'Protected assets require authorized purchase or authenticated access.',
      });
      return;
    }
    const asset = await getStoredMedia(rawKey);
    if (!asset) {
      res.status(404).send('Media not found');
      return;
    }
    const contentType = asset.contentType || 'application/octet-stream';
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (contentType.toLowerCase().startsWith('image/svg')) {
      res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'");
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(asset.buffer);
  });

  // Dispatch /api/* and /share/* routes to the marketplace router from index.ts
  app.use(async (req, res, next) => {
    if (!req.path.startsWith('/api/') && !req.path.startsWith('/share/')) {
      next();
      return;
    }

    const reqMethod = req.method.toUpperCase();
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const cookieToken = readCookieValue(req.headers.cookie, SESSION_COOKIE_NAME) || '';
    const sbAccessCookie = readCookieValue(req.headers.cookie, SB_ACCESS_COOKIE_NAME) || '';
    const sbRefreshCookie = readCookieValue(req.headers.cookie, SB_REFRESH_COOKIE_NAME) || '';
    const usingCookieAuth = !bearerToken && Boolean(cookieToken || sbAccessCookie);
    if (usingCookieAuth && !isSafeCookieMutation(req)) {
      res.status(403).json({
        error: 'Cross-origin mutation rejected.',
        message: 'Cross-origin mutation rejected.',
      });
      return;
    }
    let user = verifySessionToken(bearerToken || cookieToken);
    if (!user && sbAccessCookie) {
      let verifiedSb = await verifySupabaseUserToken(sbAccessCookie);
      if (!verifiedSb && sbRefreshCookie) {
        const refreshed = await refreshSupabaseAccessToken(sbRefreshCookie);
        if (refreshed?.accessToken) {
          verifiedSb = await verifySupabaseUserToken(refreshed.accessToken);
          if (verifiedSb) {
            res.append(
              'Set-Cookie',
              buildNamedHttpOnlyCookie(SB_ACCESS_COOKIE_NAME, refreshed.accessToken, req, refreshed.expiresIn)
            );
            res.append(
              'Set-Cookie',
              buildNamedHttpOnlyCookie(SB_REFRESH_COOKIE_NAME, refreshed.refreshToken, req, 60 * 60 * 24 * 30)
            );
          }
        }
      }
      if (verifiedSb) {
        const email = verifiedSb.email.trim().toLowerCase();
        const isOwnerEmail = email === 'salimaminu103@gmail.com';
        let resolvedId = isOwnerEmail ? 'owner-salimaminu103' : '';
        let resolvedName = verifiedSb.fullName;
        let resolvedRole = isOwnerEmail ? 'admin' : 'customer';
        try {
          const allUsers = await db.list<Record<string, unknown>>('users', { limit: 200 });
          const matched =
            allUsers.items.find((u) => String(u.supabaseAuthId || '') === verifiedSb!.supabaseUserId) ||
            allUsers.items.find((u) => String(u.email || '').trim().toLowerCase() === email);
          if (matched) {
            resolvedId = matched.id;
            resolvedName = String(matched.fullName || resolvedName);
            resolvedRole = isOwnerEmail ? 'admin' : String(matched.role || resolvedRole);
          }
        } catch {
          // keep verified identity even if directory lookup fails
        }
        try {
          const { findAdminAccountByUserOrEmail } = await import('./multi-admin');
          const adminRec = await findAdminAccountByUserOrEmail(resolvedId || undefined, email);
          if (adminRec) {
            if (!resolvedId) resolvedId = adminRec.userId;
            if (isOwnerEmail || adminRec.status === 'active') {
              resolvedRole = 'admin';
              user = {
                userId: resolvedId,
                email,
                name: resolvedName || adminRec.fullName,
                role: 'admin',
                isAdmin: true,
                isPrimaryOwner: isOwnerEmail || adminRec.isPrimaryOwner,
                adminId: adminRec.id,
                adminRoleId: isOwnerEmail ? 'primary_owner' : adminRec.roleId,
                adminRoleName: isOwnerEmail ? 'Primary Owner Admin' : adminRec.roleName,
                sessionVersion: adminRec.sessionVersion,
                adminSessionIssuedAt: Date.now(),
                supabaseAuthId: verifiedSb.supabaseUserId,
              };
            } else {
              // Suspended or removed admin loses admin privileges immediately
              user = undefined;
            }
          }
        } catch {
          // fall back below if admin store unavailable
        }
        if (!user && resolvedId) {
          user = {
            userId: resolvedId,
            email,
            name: resolvedName,
            role: resolvedRole,
            isAdmin: isOwnerEmail,
            ...(isOwnerEmail ? { isPrimaryOwner: true, adminRoleId: 'primary_owner', adminRoleName: 'Primary Owner Admin' } : {}),
            supabaseAuthId: verifiedSb.supabaseUserId,
          };
        }
        if (user) {
          res.append('Set-Cookie', buildSessionCookie(signSessionToken(user), req));
        }
      }
    }

    for (const route of compiledRoutes) {
      if (route.method !== reqMethod) continue;
      const match = route.regex.exec(req.path);
      if (!match) continue;

      const params: Record<string, string> = {};
      route.paramNames.forEach((name, idx) => {
        try {
          params[name] = decodeURIComponent(match[idx + 1] || '');
        } catch {
          params[name] = match[idx + 1] || '';
        }
      });

      const query: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.query)) {
        if (typeof v === 'string') query[k] = v;
        else if (Array.isArray(v) && typeof v[0] === 'string') query[k] = v[0];
      }

      const ctx: RouteContext = {
        req,
        res,
        params,
        query,
        body: req.body ?? {},
        user,
      };

      try {
        for (const fn of route.stack) {
          const result = await fn(ctx);
          if (result) {
            const status = result.statusCode || 200;
            if (result.headers) {
              for (const [hk, hv] of Object.entries(result.headers)) {
                res.setHeader(hk, hv);
              }
            }
            if (Buffer.isBuffer(result.body) || typeof result.body === 'string') {
              res.status(status).send(result.body);
            } else {
              res.status(status).json(result.body);
            }
            return;
          }
        }
        res.status(204).end();
        return;
      } catch (err) {
        console.error('Route handler error:', req.method, req.path, err);
        res.status(500).json({ error: 'Internal server error', message: 'Internal server error' });
        return;
      }
    }

    res.status(404).json({ error: 'Route not found', message: 'Route not found' });
  });

  return app;
}
