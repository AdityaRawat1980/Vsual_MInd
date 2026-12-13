import { Router } from 'express';
import { z } from 'zod';
import { getOwnerObjectId, requireAuth } from '../middleware/auth.js';
import { ApiError } from '../middleware/errorHandler.js';
import { getParam, validateBody, validateObjectIdParam } from '../middleware/validate.js';
import { TagModel, toTagDto } from '../models/index.js';

const createTagSchema = z.object({
  name: z.string().trim().min(1).max(50),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default('#E5B84B'),
  workspaceId: z.string().min(1).nullable().optional(),
});

export const tagsRouter = Router();

tagsRouter.use(requireAuth);

tagsRouter.get('/', async (req, res, next) => {
  try {
    const ownerId = getOwnerObjectId(req);
    const tags = await TagModel.find({ ownerId }).sort({ name: 1 }).exec();
    res.json({ tags: tags.map(toTagDto) });
  } catch (err) {
    next(err);
  }
});

tagsRouter.post('/', validateBody(createTagSchema), async (req, res, next) => {
  try {
    const ownerId = getOwnerObjectId(req);
    const normalizedName = req.body.name.toLowerCase();
    const existing = await TagModel.findOne({
      ownerId,
      workspaceId: req.body.workspaceId ?? null,
      name: normalizedName,
    }).exec();

    if (existing) {
      res.json({ tag: toTagDto(existing) });
      return;
    }

    const created = await TagModel.create({
      ownerId,
      workspaceId: req.body.workspaceId ?? null,
      name: normalizedName,
      color: req.body.color,
    });
    res.status(201).json({ tag: toTagDto(created) });
  } catch (err) {
    next(err);
  }
});

tagsRouter.delete('/:tagId', validateObjectIdParam('tagId'), async (req, res, next) => {
  try {
    const deleted = await TagModel.findOneAndDelete({
      _id: getParam(req, 'tagId'),
      ownerId: getOwnerObjectId(req),
    }).exec();
    if (!deleted) {
      throw new ApiError(404, 'NOT_FOUND', 'Tag not found');
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
