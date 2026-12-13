import type { NextFunction, Request, Response } from 'express';
import { isValidObjectId } from '@visual-mind/shared';
import type { ZodTypeAny } from 'zod';
import { ApiError } from './errorHandler.js';

export function getParam(req: Request, name: string): string {
  const raw = req.params[name];
  if (Array.isArray(raw)) {
    return raw[0] ?? '';
  }
  return raw ?? '';
}

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(result.error);
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(result.error);
      return;
    }
    req.query = result.data;
    next();
  };
}

export function validateObjectIdParam(...paramNames: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    for (const name of paramNames) {
      const value = getParam(req, name);
      if (!value || !isValidObjectId(value)) {
        next(new ApiError(400, 'VALIDATION_ERROR', `Invalid resource identifier: ${name}`));
        return;
      }
    }
    next();
  };
}
