import { createServer } from 'node:http';
import { isValidObjectId } from '@visual-mind/shared';
import { Server as SocketIOServer } from 'socket.io';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { verifyFirebaseIdToken } from './config/firebase.js';
import { BoardModel, UserModel } from './models/index.js';
import { setSocketServer } from './realtime/socketHub.js';

async function bootstrap(): Promise<void> {
  if (env.MONGODB_URI) {
    await connectDatabase();
    console.log('Connected to MongoDB');
  } else {
    console.warn('MONGODB_URI is not set; starting API without database connection');
  }

  const app = createApp();
  const httpServer = createServer(app);

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()),
      credentials: true,
    },
  });

  setSocketServer(io);

  io.use(async (socket, next) => {
    const token =
      typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token
        : '';
    if (!token) {
      next(new Error('Unauthorized'));
      return;
    }
    try {
      const decoded = await verifyFirebaseIdToken(token);
      socket.data.firebaseUid = decoded.uid;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('board:join', async (payload: { boardId?: string }) => {
      const boardId = payload?.boardId;
      if (!boardId || !isValidObjectId(boardId)) return;
      const user = await UserModel.findOne({ firebaseUid: socket.data.firebaseUid }).exec();
      if (!user) return;
      const board = await BoardModel.exists({ _id: boardId, ownerId: user._id });
      if (!board) return;
      await socket.join(`board:${boardId}`);
    });

    socket.on('board:leave', async (payload: { boardId?: string }) => {
      const boardId = payload?.boardId;
      if (!boardId) return;
      await socket.leave(`board:${boardId}`);
    });
  });

  httpServer.listen(env.PORT, () => {
    console.log(`Visual Mind API listening on port ${env.PORT}`);
  });
}

bootstrap().catch((error) => {
  console.error('Failed to start Visual Mind API:', error);
  process.exit(1);
});
