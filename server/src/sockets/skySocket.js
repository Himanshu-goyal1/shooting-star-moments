import { Server } from 'socket.io';

/**
 * Initializes Socket.IO on the HTTP server and attaches connection handlers.
 * @param {import('http').Server} httpServer
 * @param {string | string[]} allowedOrigins
 * @returns {Server}
 */
export function initSkySocket(httpServer, allowedOrigins) {
  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    connectionStateRecovery: {
      maxDisconnectionDuration: 2 * 60 * 1000,
    },
  });

  io.on('connection', (socket) => {
    socket.emit('sky:connected', {
      socketId: socket.id,
      recovered: socket.recovered,
      serverTime: new Date().toISOString(),
    });

    socket.on('disconnect', () => {
      // Connection closed cleanly
    });
  });

  return io;
}
