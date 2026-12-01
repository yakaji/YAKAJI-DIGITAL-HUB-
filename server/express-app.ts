import express, { type Express } from 'express';
import { handler } from '../index';
import { getStoredMedia, type RouteContext } from './appdeploy-sdk';
import {
  isSafeCookieMutation,
  readCookieValue,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from './auth-utils';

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

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Normalize Netlify Function prefix when invoked via /.netlify/functions/api/*
  app.use((req, _res, next) => {
    if (req.url.startsWith('/.netlify/functions/api')) {
      const stripped = req.url.slice('/.netlify/functions/api'.length);
      req.url = stripped.startsWith('/') ? stripped : `/${stripped}`;
    }
    next();
  });

  // Serve uploaded media stored via storage.write (excluding private KYC documents)
  app.use('/_storage', async (req, res) => {
    const rawKey = decodeURIComponent(req.path.replace(/^\/+/, ''));
    if (!rawKey || rawKey.startsWith('vendor-kyc/') || rawKey.includes('/vendor-kyc/')) {
      res.status(403).json({
        error: 'Verification documents require authenticated access.',
        message: 'Verification documents require authenticated access.',
      });
      return;
    }
    const asset = await getStoredMedia(rawKey);
    if (!asset) {
      res.status(404).send('Media not found');
      return;
    }
    res.setHeader('Content-Type', asset.contentType || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=3600');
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
    const usingCookieAuth = !bearerToken && Boolean(cookieToken);
    if (usingCookieAuth && !isSafeCookieMutation(req)) {
      res.status(403).json({
        error: 'Cross-origin mutation rejected.',
        message: 'Cross-origin mutation rejected.',
      });
      return;
    }
    const user = verifySessionToken(bearerToken || cookieToken);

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
