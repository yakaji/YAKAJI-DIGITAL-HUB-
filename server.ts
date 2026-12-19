import express from 'express';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { getInitialCatalogHtmlBootstrap } from './index';
import { createApiExpressApp } from './server/express-app';
import { registerWsBroadcaster } from './server/appdeploy-sdk';
import { injectCatalogBootstrapIntoHtml } from './src/utils/catalogBootstrap';
import {
  readCookieValue,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from './server/auth-utils';

const PORT = Number(process.env.PORT) || 3000;
const app = createApiExpressApp();
app.set('etag', 'strong');

app.get('/healthz', (_req, res) => {
  res.status(200).json({ ok: true, status: 'healthy', uptimeSeconds: Math.round(process.uptime()) });
});

async function startServer() {
  const server = http.createServer(app);
  // Keep-alive timeouts aligned for Cloud Run / load balancer proxies
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;

  // Multiplex WebSocket server on port 3000 at /ws
  const wss = new WebSocketServer({ server, path: '/ws' });
  const clientsByConn = new Map<string, { socket: WebSocket; userId?: string }>();

  wss.on('connection', (socket, req) => {
    const connId = `ws-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let userId: string | undefined;
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const queryToken = url.searchParams.get('token') || undefined;
      const cookieToken = readCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
      userId = verifySessionToken(queryToken || cookieToken)?.userId;
    } catch {
      userId = undefined;
    }
    clientsByConn.set(connId, { socket, userId });
    socket.send(JSON.stringify({ type: 'connected', connectionId: connId }));
    socket.on('close', () => {
      clientsByConn.delete(connId);
    });
  });

  registerWsBroadcaster(
    (connectionIds, message) => {
      const payload = JSON.stringify(message);
      for (const id of connectionIds) {
        const client = clientsByConn.get(id);
        if (client && client.socket.readyState === 1) {
          client.socket.send(payload);
        }
      }
    },
    (userIds, message) => {
      const targetSet = new Set(userIds);
      const payload = JSON.stringify(message);
      let count = 0;
      for (const client of clientsByConn.values()) {
        if (client.userId && targetSet.has(client.userId) && client.socket.readyState === 1) {
          client.socket.send(payload);
          count++;
        }
      }
      return count;
    }
  );

  async function loadBootstrapPayloadSafe() {
    try {
      return await Promise.race([
        getInitialCatalogHtmlBootstrap(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
    } catch {
      return null;
    }
  }

  function isHtmlPageNavigation(req: express.Request): boolean {
    if (req.method !== 'GET') return false;
    const reqPath = req.path || '/';
    if (
      reqPath.startsWith('/api/') ||
      reqPath.startsWith('/share/') ||
      reqPath.startsWith('/_storage/') ||
      reqPath.startsWith('/assets/') ||
      reqPath.startsWith('/src/') ||
      reqPath.startsWith('/node_modules/') ||
      reqPath.startsWith('/@')
    ) {
      return false;
    }
    if (/\.[a-zA-Z0-9]{1,8}$/.test(reqPath) && !reqPath.endsWith('.html')) {
      return false;
    }
    const accept = String(req.headers.accept || '');
    return accept.includes('text/html') || accept === '*/*' || !accept;
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.use(async (req, res, next) => {
      if (!isHtmlPageNavigation(req)) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const template = await fs.readFile(indexPath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const bootstrap = await loadBootstrapPayloadSafe();
        const html = injectCatalogBootstrapIntoHtml(transformed, bootstrap);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const assetsDir = path.join(distDir, 'assets');
    let cachedProdHtml: string | null = null;
    const readProdHtml = async () => {
      if (!cachedProdHtml) {
        cachedProdHtml = await fs.readFile(path.join(distDir, 'index.html'), 'utf8');
      }
      return cachedProdHtml;
    };
    app.use('/assets', express.static(assetsDir, { maxAge: '1y', immutable: true, etag: true }));
    app.use(express.static(distDir, { index: false, maxAge: '5m', etag: true }));
    app.use(async (req, res) => {
      try {
        const template = await readProdHtml();
        const bootstrap = await loadBootstrapPayloadSafe();
        const html = injectCatalogBootstrapIntoHtml(template, bootstrap);
        res.setHeader('Cache-Control', 'no-cache');
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(html);
      } catch {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(distDir, 'index.html'));
      }
    });
  }

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down gracefully...`);
    for (const client of clientsByConn.values()) {
      try {
        client.socket.close(1001, 'Server shutting down');
      } catch {
        // ignore close error
      }
    }
    wss.close();
    server.close(async () => {
      try {
        const { pool } = await import('./src/db/index');
        await pool.end();
      } catch {
        // ignore pool shutdown error
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 8000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Yakaji Digital Hub running on http://0.0.0.0:${PORT}`);
    void getInitialCatalogHtmlBootstrap().catch(() => {});
  });
}

startServer();
