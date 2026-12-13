import { Router } from 'express';
import {
  batchSyncSchema,
  createBoardSchema,
  PANEL_TYPES,
  updateBoardSchema,
  type PanelType,
} from '@visual-mind/shared';
import { getOwnerObjectId, requireAuth } from '../middleware/auth.js';
import { getParam, validateBody, validateObjectIdParam } from '../middleware/validate.js';
import {
  createBoard,
  deleteBoard,
  duplicateBoard,
  getBoardBundle,
  listBoardsInWorkspace,
  listRecentAndFavoriteBoards,
  updateBoard,
} from '../services/boardService.js';
import { getBoardGraphProjection } from '../services/searchService.js';
import { applyBatchSync } from '../services/syncService.js';

export const boardsRouter = Router();

boardsRouter.get('/boards/recent', requireAuth, async (req, res, next) => {
  try {
    const data = await listRecentAndFavoriteBoards(getOwnerObjectId(req));
    res.json(data);
  } catch (err) {
    next(err);
  }
});

boardsRouter.get(
  '/workspaces/:workspaceId/boards',
  requireAuth,
  validateObjectIdParam('workspaceId'),
  async (req, res, next) => {
    try {
      const boards = await listBoardsInWorkspace(
        getOwnerObjectId(req),
        getParam(req, 'workspaceId')
      );
      res.json({ boards });
    } catch (err) {
      next(err);
    }
  }
);

boardsRouter.post(
  '/workspaces/:workspaceId/boards',
  requireAuth,
  validateObjectIdParam('workspaceId'),
  validateBody(createBoardSchema),
  async (req, res, next) => {
    try {
      const board = await createBoard(
        getOwnerObjectId(req),
        getParam(req, 'workspaceId'),
        req.body
      );
      res.status(201).json({ board });
    } catch (err) {
      next(err);
    }
  }
);

boardsRouter.get(
  '/boards/:boardId',
  requireAuth,
  validateObjectIdParam('boardId'),
  async (req, res, next) => {
    try {
      const bundle = await getBoardBundle(getOwnerObjectId(req), getParam(req, 'boardId'));
      res.json(bundle);
    } catch (err) {
      next(err);
    }
  }
);

boardsRouter.patch(
  '/boards/:boardId',
  requireAuth,
  validateObjectIdParam('boardId'),
  validateBody(updateBoardSchema),
  async (req, res, next) => {
    try {
      const board = await updateBoard(getOwnerObjectId(req), getParam(req, 'boardId'), req.body);
      res.json({ board });
    } catch (err) {
      next(err);
    }
  }
);

boardsRouter.post(
  '/boards/:boardId/duplicate',
  requireAuth,
  validateObjectIdParam('boardId'),
  async (req, res, next) => {
    try {
      const board = await duplicateBoard(getOwnerObjectId(req), getParam(req, 'boardId'));
      res.status(201).json({ board });
    } catch (err) {
      next(err);
    }
  }
);

boardsRouter.delete(
  '/boards/:boardId',
  requireAuth,
  validateObjectIdParam('boardId'),
  async (req, res, next) => {
    try {
      await deleteBoard(getOwnerObjectId(req), getParam(req, 'boardId'));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

boardsRouter.post(
  '/boards/:boardId/sync',
  requireAuth,
  validateObjectIdParam('boardId'),
  validateBody(batchSyncSchema),
  async (req, res, next) => {
    try {
      const senderSocketId =
        typeof req.headers['x-socket-id'] === 'string' ? req.headers['x-socket-id'] : undefined;
      const result = await applyBatchSync(
        getOwnerObjectId(req),
        getParam(req, 'boardId'),
        req.body,
        senderSocketId
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

boardsRouter.get(
  '/boards/:boardId/graph',
  requireAuth,
  validateObjectIdParam('boardId'),
  async (req, res, next) => {
    try {
      const rawType = typeof req.query.panelType === 'string' ? req.query.panelType : undefined;
      const panelType =
        rawType && PANEL_TYPES.includes(rawType as PanelType) ? (rawType as PanelType) : undefined;
      const tag =
        typeof req.query.tag === 'string' && req.query.tag.trim()
          ? req.query.tag.trim()
          : undefined;
      const graph = await getBoardGraphProjection(
        getOwnerObjectId(req),
        getParam(req, 'boardId'),
        { tag, panelType }
      );
      res.json(graph);
    } catch (err) {
      next(err);
    }
  }
);
