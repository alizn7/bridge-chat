import { io, Socket } from 'socket.io-client';
import { getToken } from './api';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || '';

let socket: Socket | null = null;

export const getSocket = (): Socket => {
  if (!socket) {
    const options = {
      path: '/socket.io/',
      autoConnect: false,
      auth: (cb: (data: object) => void) => cb({ token: getToken() }),
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      timeout: 20000,
    };
    socket = SOCKET_URL ? io(SOCKET_URL, options) : io(options);
  }
  return socket;
};

export const closeSocket = () => {
  socket?.removeAllListeners();
  socket?.disconnect();
  socket = null;
};
