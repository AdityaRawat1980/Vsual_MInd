import type { NextFunction, Request, Response } from 'express';
import { isValidObjectId } from '@visual-mind/shared';
import mongoose from 'mongoose';
import { verifyFirebaseIdToken } from '../config/firebase.js';
import { UserModel, type UserDoc } from '../models/User.js';
import { WorkspaceModel } from '../models/Workspace.js';
import { BoardModel } from '../models/Board.js';
import { ApiError } from './errorHandler.js';

export interface AuthenticatedRequestUser {
  id: string;
  firebaseUid: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedRequestUser;
      userDoc?: UserDoc;
    }
  }
}

export async function provisionUser(decoded: {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
}): Promise<UserDoc> {
  const existing = await UserModel.findOne({ firebaseUid: decoded.uid });
  if (existing) {
    return existing;
  }

  const email = (decoded.email ?? `${decoded.uid}@users.visualmind.local`).toLowerCase();
  const displayName = decoded.name?.trim() || email.split('@')[0] || 'User';

  const user = await UserModel.create({
    firebaseUid: decoded.uid,
    email,
    displayName,
    avatarUrl: decoded.picture,
  });

  // Seed an initial workspace & starter board for brand-new users
  const workspace = await WorkspaceModel.create({
    ownerId: user._id,
    name: 'Personal Knowledge',
    description: 'Your default visual thinking workspace',
    color: '#E5B84B',
  });

  const board = await BoardModel.create({
    ownerId: user._id,
    workspaceId: workspace._id,
    title: 'Getting Started',
    backgroundStyle: 'dots',
  });

  user.preferences = {
    theme: 'dark',
    defaultGrid: 'dots',
    lastWorkspaceId: workspace._id,
    lastBoardId: board._id,
  };
  await user.save();

  return user;
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(new ApiError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization header'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next(new ApiError(401, 'UNAUTHORIZED', 'Empty bearer token'));
    return;
  }

  try {
    const decoded = await verifyFirebaseIdToken(token);

    if (mongoose.connection.readyState === 1) {
      const userDoc = await provisionUser(decoded);
      req.userDoc = userDoc;
      req.authUser = {
        id: userDoc._id.toString(),
        firebaseUid: userDoc.firebaseUid,
        email: userDoc.email,
        displayName: userDoc.displayName,
        avatarUrl: userDoc.avatarUrl ?? undefined,
      };
    } else {
      req.authUser = {
        id: decoded.uid,
        firebaseUid: decoded.uid,
        email: decoded.email ?? '',
        displayName: decoded.name ?? decoded.email?.split('@')[0] ?? 'User',
        avatarUrl: decoded.picture,
      };
    }

    next();
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes('not configured')
        ? 'Authentication provider is not configured on the server'
        : 'Invalid or expired authentication token';
    const status =
      err instanceof Error && err.message.includes('not configured') ? 503 : 401;
    const code = status === 503 ? 'SERVICE_UNAVAILABLE' : 'UNAUTHORIZED';
    next(new ApiError(status, code, message));
  }
}

export function getOwnerObjectId(req: Request): mongoose.Types.ObjectId {
  if (!req.authUser) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  if (!isValidObjectId(req.authUser.id)) {
    throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database connection is unavailable');
  }
  return new mongoose.Types.ObjectId(req.authUser.id);
}
