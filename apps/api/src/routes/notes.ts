import { Router } from 'express';
import { createNoteSchema, updateNoteSchema } from '@visual-mind/shared';
import { getOwnerObjectId, requireAuth } from '../middleware/auth.js';
import { getParam, validateBody, validateObjectIdParam } from '../middleware/validate.js';
import {
  createNote,
  deleteNote,
  listNoteVersions,
  restoreNoteVersion,
  updateNote,
} from '../services/noteService.js';

export const notesRouter = Router();

notesRouter.post(
  '/boards/:boardId/notes',
  requireAuth,
  validateObjectIdParam('boardId'),
  validateBody(createNoteSchema),
  async (req, res, next) => {
    try {
      const note = await createNote(getOwnerObjectId(req), getParam(req, 'boardId'), req.body);
      res.status(201).json({ note });
    } catch (err) {
      next(err);
    }
  }
);

notesRouter.patch(
  '/notes/:noteId',
  requireAuth,
  validateObjectIdParam('noteId'),
  validateBody(updateNoteSchema),
  async (req, res, next) => {
    try {
      const note = await updateNote(getOwnerObjectId(req), getParam(req, 'noteId'), req.body);
      res.json({ note });
    } catch (err) {
      next(err);
    }
  }
);

notesRouter.delete(
  '/notes/:noteId',
  requireAuth,
  validateObjectIdParam('noteId'),
  async (req, res, next) => {
    try {
      await deleteNote(getOwnerObjectId(req), getParam(req, 'noteId'));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

notesRouter.get(
  '/notes/:noteId/versions',
  requireAuth,
  validateObjectIdParam('noteId'),
  async (req, res, next) => {
    try {
      const versions = await listNoteVersions(getOwnerObjectId(req), getParam(req, 'noteId'));
      res.json({ versions });
    } catch (err) {
      next(err);
    }
  }
);

notesRouter.post(
  '/notes/:noteId/versions/:versionId/restore',
  requireAuth,
  validateObjectIdParam('noteId', 'versionId'),
  async (req, res, next) => {
    try {
      const note = await restoreNoteVersion(
        getOwnerObjectId(req),
        getParam(req, 'noteId'),
        getParam(req, 'versionId')
      );
      res.json({ note });
    } catch (err) {
      next(err);
    }
  }
);
