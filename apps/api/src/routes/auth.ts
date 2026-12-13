import { Router } from 'express';
import { userPreferencesSchema } from '@visual-mind/shared';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { toUserDto, UserModel } from '../models/User.js';

export const authRouter = Router();

authRouter.get('/me', requireAuth, (req, res) => {
  if (req.userDoc) {
    res.json({ user: toUserDto(req.userDoc) });
    return;
  }
  res.json({ user: req.authUser });
});

authRouter.patch(
  '/preferences',
  requireAuth,
  validateBody(userPreferencesSchema),
  async (req, res, next) => {
    try {
      if (!req.userDoc) {
        res.status(503).json({
          error: { code: 'SERVICE_UNAVAILABLE', message: 'Database unavailable' },
        });
        return;
      }
      const updated = await UserModel.findByIdAndUpdate(
        req.userDoc._id,
        {
          $set: {
            ...(req.body.theme ? { 'preferences.theme': req.body.theme } : {}),
            ...(req.body.defaultGrid ? { 'preferences.defaultGrid': req.body.defaultGrid } : {}),
            ...(req.body.lastWorkspaceId !== undefined
              ? { 'preferences.lastWorkspaceId': req.body.lastWorkspaceId }
              : {}),
            ...(req.body.lastBoardId !== undefined
              ? { 'preferences.lastBoardId': req.body.lastBoardId }
              : {}),
          },
        },
        { new: true }
      ).exec();
      res.json({ user: updated ? toUserDto(updated) : toUserDto(req.userDoc) });
    } catch (err) {
      next(err);
    }
  }
);
