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

const PORT = 3000;
const app = createApiExpressApp();

async function startServer() {
  const server = http.createServer(app);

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
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Yakaji Digital Hub running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
