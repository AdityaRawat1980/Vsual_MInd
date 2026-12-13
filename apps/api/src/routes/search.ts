import { Router } from 'express';
import { searchQuerySchema } from '@visual-mind/shared';
import { getOwnerObjectId, requireAuth } from '../middleware/auth.js';
import { validateQuery } from '../middleware/validate.js';
import { globalSearch } from '../services/searchService.js';

export const searchRouter = Router();

searchRouter.use(requireAuth);

searchRouter.get('/', validateQuery(searchQuerySchema), async (req, res, next) => {
  try {
    const query = req.query as unknown as {
      q: string;
      workspaceId?: string;
      panelType?: import('@visual-mind/shared').PanelType;
      tag?: string;
      limit: number;
    };
    const results = await globalSearch(getOwnerObjectId(req), query);
    res.json(results);
  } catch (err) {
    next(err);
  }
});
