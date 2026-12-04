import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { createApiExpressApp } from './server/express-app';
import { registerWsBroadcaster } from './server/appdeploy-sdk';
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

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const assetsDir = path.join(distDir, 'assets');
    app.use('/assets', express.static(assetsDir, { maxAge: '1y', immutable: true, etag: true }));
    app.use(express.static(distDir, { maxAge: '5m', etag: true }));
    app.use((_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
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
  });
}

startServer();
