import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorHandler.js';
import {
  AttachmentModel,
  BoardModel,
  ConnectionModel,
  NoteModel,
  VersionHistoryModel,
  WorkspaceModel,
  toWorkspaceDto,
} from '../models/index.js';
import { getStorageProvider } from './storageService.js';

export async function listWorkspaces(ownerId: mongoose.Types.ObjectId) {
  const workspaces = await WorkspaceModel.find({ ownerId, isArchived: false })
    .sort({ sortOrder: 1, createdAt: 1 })
    .exec();

  const boardCounts = await BoardModel.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
    { $match: { ownerId, isArchived: false } },
    { $group: { _id: '$workspaceId', count: { $sum: 1 } } },
  ]);

  const countMap = new Map(boardCounts.map((item) => [item._id.toString(), item.count]));
  return workspaces.map((w) => toWorkspaceDto(w, countMap.get(w._id.toString()) ?? 0));
}

export async function createWorkspace(
  ownerId: mongoose.Types.ObjectId,
  data: { name: string; description?: string; icon?: string; color: string }
) {
  const count = await WorkspaceModel.countDocuments({ ownerId, isArchived: false });
  const workspace = await WorkspaceModel.create({
    ownerId,
    name: data.name,
    description: data.description,
    icon: data.icon,
    color: data.color,
    sortOrder: count,
  });

  // Automatically create an initial board so the workspace is immediately usable
  await BoardModel.create({
    ownerId,
    workspaceId: workspace._id,
    title: `${data.name} Board`,
    backgroundStyle: 'dots',
  });

  return toWorkspaceDto(workspace, 1);
}

export async function updateWorkspace(
  ownerId: mongoose.Types.ObjectId,
  workspaceId: string,
  patch: Partial<{
    name: string;
    description: string;
    icon: string;
    color: string;
    isArchived: boolean;
    sortOrder: number;
  }>
) {
  const updated = await WorkspaceModel.findOneAndUpdate(
    { _id: workspaceId, ownerId },
    { $set: patch },
    { new: true }
  ).exec();

  if (!updated) {
    throw new ApiError(404, 'NOT_FOUND', 'Workspace not found');
  }
  return toWorkspaceDto(updated);
}

export async function deleteWorkspace(ownerId: mongoose.Types.ObjectId, workspaceId: string) {
  const workspace = await WorkspaceModel.findOne({ _id: workspaceId, ownerId }).exec();
  if (!workspace) {
    throw new ApiError(404, 'NOT_FOUND', 'Workspace not found');
  }

  const boards = await BoardModel.find({ ownerId, workspaceId: workspace._id }).select('_id').exec();
  const boardIds = boards.map((b) => b._id);

  const attachments = await AttachmentModel.find({
    ownerId,
    workspaceId: workspace._id,
  }).exec();
  const storage = getStorageProvider();
  await Promise.all(attachments.map((att) => storage.delete(att.storageKey)));

  await Promise.all([
    AttachmentModel.deleteMany({ ownerId, workspaceId: workspace._id }),
    VersionHistoryModel.deleteMany({ ownerId, boardId: { $in: boardIds } }),
    ConnectionModel.deleteMany({ ownerId, workspaceId: workspace._id }),
    NoteModel.deleteMany({ ownerId, workspaceId: workspace._id }),
    BoardModel.deleteMany({ ownerId, workspaceId: workspace._id }),
    WorkspaceModel.deleteOne({ _id: workspace._id, ownerId }),
  ]);
}
