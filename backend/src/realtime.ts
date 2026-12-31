import type { Server } from 'socket.io';

let io: Server | null = null;
const online = new Map<number, Set<string>>();

export const setIO = (server: Server) => {
  io = server;
};

export const convRoom = (id: number) => `conversation:${id}`;
export const userRoom = (id: number) => `user:${id}`;

export const emitToConversation = (id: number, event: string, payload: unknown) => {
  io?.to(convRoom(id)).emit(event, payload);
};

export const emitToUser = (id: number, event: string, payload: unknown) => {
  io?.to(userRoom(id)).emit(event, payload);
};

export const joinConversation = (userIds: number[], conversationId: number) => {
  for (const id of userIds) io?.in(userRoom(id)).socketsJoin(convRoom(conversationId));
};

export const leaveConversation = (userId: number, conversationId: number) => {
  io?.in(userRoom(userId)).socketsLeave(convRoom(conversationId));
};

export const disconnectUser = (userId: number, exceptSocketId?: string) => {
  const room = io?.in(userRoom(userId)).except(exceptSocketId ?? []);
  room?.emit('session:revoked', {});
  room?.disconnectSockets(true);
};

export const addSocket = (userId: number, socketId: string): boolean => {
  const sockets = online.get(userId) ?? new Set<string>();
  sockets.add(socketId);
  online.set(userId, sockets);
  return sockets.size === 1;
};

export const removeSocket = (userId: number, socketId: string): boolean => {
  const sockets = online.get(userId);
  if (!sockets) return false;
  sockets.delete(socketId);
  if (sockets.size > 0) return false;
  online.delete(userId);
  return true;
};

export const isOnline = (userId: number) => online.has(userId);
export const onlineCount = () => online.size;
