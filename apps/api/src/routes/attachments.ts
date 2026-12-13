import path from 'node:path';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { isValidObjectId, MAX_UPLOAD_BYTES } from '@visual-mind/shared';
import { getOwnerObjectId, requireAuth } from '../middleware/auth.js';
import { ApiError } from '../middleware/errorHandler.js';
import { getParam, validateObjectIdParam } from '../middleware/validate.js';
import { AttachmentModel, BoardModel, NoteModel, toAttachmentDto } from '../models/index.js';
import { getStorageProvider, validateUploadFile } from '../services/storageService.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});

const uploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

export const attachmentsRouter = Router();

attachmentsRouter.use(requireAuth);

attachmentsRouter.post(
  '/upload',
  uploadLimiter,
  upload.single('file'),
  async (req, res, next) => {
    try {
      const ownerId = getOwnerObjectId(req);
      const file = validateUploadFile(req.file);

      const boardId = typeof req.body?.boardId === 'string' ? req.body.boardId : '';
      const noteId = typeof req.body?.noteId === 'string' ? req.body.noteId : undefined;
      if (!isValidObjectId(boardId)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Valid boardId is required');
      }

      const board = await BoardModel.findOne({ _id: boardId, ownerId }).exec();
      if (!board) {
        throw new ApiError(404, 'NOT_FOUND', 'Board not found');
      }

      if (noteId) {
        if (!isValidObjectId(noteId)) {
          throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid noteId');
        }
        const note = await NoteModel.findOne({ _id: noteId, ownerId, boardId: board._id }).exec();
        if (!note) {
          throw new ApiError(404, 'NOT_FOUND', 'Note not found on this board');
        }
      }

      const storage = getStorageProvider();
      const stored = await storage.upload({
        buffer: file.buffer,
        fileName: file.originalname,
        mimeType: file.mimetype,
        ownerId: ownerId.toString(),
      });

      const attachment = await AttachmentModel.create({
        ownerId,
        workspaceId: board.workspaceId,
        boardId: board._id,
        noteId: noteId ?? undefined,
        fileName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storageProvider: stored.storageProvider,
        storageKey: stored.storageKey,
        url: stored.url,
        thumbnailUrl: stored.thumbnailUrl,
      });

      if (noteId) {
        await NoteModel.updateOne(
          { _id: noteId, ownerId },
          { $addToSet: { attachmentIds: attachment._id } }
        );
      }

      res.status(201).json({ attachment: toAttachmentDto(attachment) });
    } catch (err) {
      next(err);
    }
  }
);

attachmentsRouter.get('/file/:storageKey', async (req, res, next) => {
  try {
    const ownerId = getOwnerObjectId(req);
    const decodedKey = decodeURIComponent(getParam(req, 'storageKey'));
    const attachment = await AttachmentModel.findOne({
      ownerId,
      storageKey: decodedKey,
      storageProvider: 'local',
    }).exec();

    if (!attachment) {
      throw new ApiError(404, 'NOT_FOUND', 'Attachment file not found');
    }

    const uploadsRoot = path.resolve(process.cwd(), 'uploads');
    const resolved = path.resolve(uploadsRoot, attachment.storageKey);
    if (!resolved.startsWith(uploadsRoot)) {
      throw new ApiError(403, 'FORBIDDEN', 'Invalid attachment path');
    }

    res.type(attachment.mimeType);
    res.sendFile(resolved);
  } catch (err) {
    next(err);
  }
});

attachmentsRouter.delete(
  '/:attachmentId',
  validateObjectIdParam('attachmentId'),
  async (req, res, next) => {
    try {
      const ownerId = getOwnerObjectId(req);
      const attachment = await AttachmentModel.findOneAndDelete({
        _id: getParam(req, 'attachmentId'),
        ownerId,
      }).exec();

      if (!attachment) {
        throw new ApiError(404, 'NOT_FOUND', 'Attachment not found');
      }

      await getStorageProvider().delete(attachment.storageKey);
      if (attachment.noteId) {
        await NoteModel.updateOne(
          { _id: attachment.noteId, ownerId },
          { $pull: { attachmentIds: attachment._id } }
        );
      }

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);
