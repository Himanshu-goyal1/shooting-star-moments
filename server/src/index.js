import dotenv from 'dotenv';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApp } from './app.js';
import pool, { checkDbHealth } from './config/db.js';
import { initSkySocket } from './sockets/skySocket.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const PORT = Number(process.env.PORT || 5000);
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = createApp();
const server = http.createServer(app);
const io = initSkySocket(server, allowedOrigins);

app.set('io', io);

async function startServer() {
  try {
    await checkDbHealth();
    console.log('[DB] MySQL connection pool verified.');
  } catch (err) {
    console.warn('[DB] Warning: initial MySQL health check failed:', err.message);
  }

  server.listen(PORT, () => {
    console.log(`[Server] Shooting Star Moments listening on http://localhost:${PORT}`);
  });
}

function gracefulShutdown(signal) {
  console.log(`[Server] Received ${signal}. Shutting down gracefully...`);
  io.close(() => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  });
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

startServer();
