import type { Server as SocketIOServer } from 'socket.io';

let ioInstance: SocketIOServer | null = null;

export function setSocketServer(io: SocketIOServer): void {
  ioInstance = io;
}

export function emitBoardSynced(
  boardId: string,
  payload: Record<string, unknown>,
  senderSocketId?: string
): void {
  if (!ioInstance) return;
  const room = `board:${boardId}`;
  if (senderSocketId) {
    ioInstance.to(room).except(senderSocketId).emit('board:synced', payload);
  } else {
    ioInstance.to(room).emit('board:synced', payload);
  }
}

export function emitBoardUpdated(boardId: string, board: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`board:${boardId}`).emit('board:updated', { boardId, board });
}
