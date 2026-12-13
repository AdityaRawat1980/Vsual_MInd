import { Router } from 'express';
import { createWorkspaceSchema, updateWorkspaceSchema } from '@visual-mind/shared';
import { getOwnerObjectId, requireAuth } from '../middleware/auth.js';
import { getParam, validateBody, validateObjectIdParam } from '../middleware/validate.js';
import {
  createWorkspace,
  deleteWorkspace,
  listWorkspaces,
  updateWorkspace,
} from '../services/workspaceService.js';

export const workspacesRouter = Router();

workspacesRouter.use(requireAuth);

workspacesRouter.get('/', async (req, res, next) => {
  try {
    const workspaces = await listWorkspaces(getOwnerObjectId(req));
    res.json({ workspaces });
  } catch (err) {
    next(err);
  }
});

workspacesRouter.post('/', validateBody(createWorkspaceSchema), async (req, res, next) => {
  try {
    const workspace = await createWorkspace(getOwnerObjectId(req), req.body);
    res.status(201).json({ workspace });
  } catch (err) {
    next(err);
  }
});

workspacesRouter.patch(
  '/:workspaceId',
  validateObjectIdParam('workspaceId'),
  validateBody(updateWorkspaceSchema),
  async (req, res, next) => {
    try {
      const workspace = await updateWorkspace(
        getOwnerObjectId(req),
        getParam(req, 'workspaceId'),
        req.body
      );
      res.json({ workspace });
    } catch (err) {
      next(err);
    }
  }
);

workspacesRouter.delete(
  '/:workspaceId',
  validateObjectIdParam('workspaceId'),
  async (req, res, next) => {
    try {
      await deleteWorkspace(getOwnerObjectId(req), getParam(req, 'workspaceId'));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);
