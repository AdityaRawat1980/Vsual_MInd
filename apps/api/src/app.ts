import cors from 'cors';
import express, { type Express } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { getDatabaseStatus } from './config/db.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { attachmentsRouter } from './routes/attachments.js';
import { authRouter } from './routes/auth.js';
import { boardsRouter } from './routes/boards.js';
import { connectionsRouter } from './routes/connections.js';
import { notesRouter } from './routes/notes.js';
import { searchRouter } from './routes/search.js';
import { tagsRouter } from './routes/tags.js';
import { workspacesRouter } from './routes/workspaces.js';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '4mb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests, please slow down',
      },
    },
  });

  app.use('/api', apiLimiter);

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'visual-mind-api',
      db: getDatabaseStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/workspaces', workspacesRouter);
  app.use('/api/v1', boardsRouter);
  app.use('/api/v1', notesRouter);
  app.use('/api/v1', connectionsRouter);
  app.use('/api/v1/search', searchRouter);
  app.use('/api/v1/tags', tagsRouter);
  app.use('/api/v1/attachments', attachmentsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
