import { Server } from 'socket.io';

/**
 * Initializes Socket.IO on the HTTP server and attaches connection handlers.
 * @param {import('http').Server} httpServer
 * @param {string | string[]} allowedOrigins
 * @returns {Server}
 */
export function initSkySocket(httpServer, allowedOrigins) {
  const origins = Array.isArray(allowedOrigins)
    ? allowedOrigins
    : [allowedOrigins];

  console.log('[Socket] Allowed origins:', origins);

  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        console.log('[Socket CORS] Incoming origin:', origin);

        if (!origin || origins.includes(origin)) {
          callback(null, true);
        } else {
          console.warn('[Socket CORS] Blocked origin:', origin);
          callback(new Error('Origin not allowed by Socket.IO CORS'));
        }
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
    connectionStateRecovery: {
      maxDisconnectionDuration: 2 * 60 * 1000,
    },
  });

  io.on('connection', (socket) => {
    console.log('[Socket] Connected:', socket.id);

    socket.emit('sky:connected', {
      socketId: socket.id,
      recovered: socket.recovered,
      serverTime: new Date().toISOString(),
    });

    socket.on('disconnect', () => {
      console.log('[Socket] Disconnected:', socket.id);
    });
  });

  return io;
}