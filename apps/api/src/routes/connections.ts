import { Router } from 'express';
import { createConnectionSchema, updateConnectionSchema } from '@visual-mind/shared';
import { getOwnerObjectId, requireAuth } from '../middleware/auth.js';
import { getParam, validateBody, validateObjectIdParam } from '../middleware/validate.js';
import {
  createConnection,
  deleteConnection,
  updateConnection,
} from '../services/connectionService.js';

export const connectionsRouter = Router();

connectionsRouter.post(
  '/boards/:boardId/connections',
  requireAuth,
  validateObjectIdParam('boardId'),
  validateBody(createConnectionSchema),
  async (req, res, next) => {
    try {
      const connection = await createConnection(
        getOwnerObjectId(req),
        getParam(req, 'boardId'),
        req.body
      );
      res.status(201).json({ connection });
    } catch (err) {
      next(err);
    }
  }
);

connectionsRouter.patch(
  '/connections/:connectionId',
  requireAuth,
  validateObjectIdParam('connectionId'),
  validateBody(updateConnectionSchema),
  async (req, res, next) => {
    try {
      const connection = await updateConnection(
        getOwnerObjectId(req),
        getParam(req, 'connectionId'),
        req.body
      );
      res.json({ connection });
    } catch (err) {
      next(err);
    }
  }
);

connectionsRouter.delete(
  '/connections/:connectionId',
  requireAuth,
  validateObjectIdParam('connectionId'),
  async (req, res, next) => {
    try {
      await deleteConnection(getOwnerObjectId(req), getParam(req, 'connectionId'));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);
