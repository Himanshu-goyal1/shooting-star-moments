import { io } from 'socket.io-client';
import { useSkyStore } from '../store/useSkyStore.js';

const SOCKET_URL = import.meta.env.VITE_API_URL || undefined;

let socketInstance = null;
let hasConnectedOnce = false;

/**
 * Initializes or returns the singleton Socket.IO client wired to Zustand sky state.
 * Handles deduplication and reconnect recovery sync automatically.
 */
export function initSocketClient() {
  if (socketInstance) {
    return socketInstance;
  }

  socketInstance = io(SOCKET_URL, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
  });

  socketInstance.on('connect', () => {
    const store = useSkyStore.getState();
    store.setSocketConnected(true);

    if (hasConnectedOnce && !socketInstance.recovered) {
      store.syncMomentsAfterReconnect();
    }
    hasConnectedOnce = true;
  });

  socketInstance.on('disconnect', () => {
    useSkyStore.getState().setSocketConnected(false);
  });

  socketInstance.on('moment:created', (moment) => {
    useSkyStore.getState().upsertMoment(moment, {
      triggerAnimation: true,
      showToast: true,
    });
  });

  socketInstance.on('reaction:updated', (payload) => {
    if (payload && payload.moment_id && payload.reactions) {
      useSkyStore.getState().updateMomentReactions(payload.moment_id, payload.reactions);
    }
  });

  return socketInstance;
}

export function disconnectSocketClient() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    hasConnectedOnce = false;
  }
}
