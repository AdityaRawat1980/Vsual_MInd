import mongoose from 'mongoose';
import {
  isValidObjectId,
  type ConnectionDirection,
  type ConnectionLineStyle,
  type RelationshipType,
} from '@visual-mind/shared';
import { ApiError } from '../middleware/errorHandler.js';
import { BoardModel, ConnectionModel, NoteModel, toConnectionDto } from '../models/index.js';

export async function createConnection(
  ownerId: mongoose.Types.ObjectId,
  boardId: string,
  input: {
    id?: string;
    sourceNoteId: string;
    targetNoteId: string;
    relationshipType: RelationshipType;
    label: string;
    direction: ConnectionDirection;
    lineStyle: ConnectionLineStyle;
  }
) {
  if (!isValidObjectId(input.sourceNoteId) || !isValidObjectId(input.targetNoteId)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid source or target note ID');
  }

  const [board, sourceNote, targetNote] = await Promise.all([
    BoardModel.findOne({ _id: boardId, ownerId, isArchived: false }).exec(),
    NoteModel.findOne({ _id: input.sourceNoteId, ownerId, boardId, deletedAt: null }).exec(),
    NoteModel.findOne({ _id: input.targetNoteId, ownerId, boardId, deletedAt: null }).exec(),
  ]);

  if (!board) {
    throw new ApiError(404, 'NOT_FOUND', 'Board not found');
  }
  if (!sourceNote || !targetNote) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Both source and target notes must exist on this board'
    );
  }

  const connId =
    input.id && isValidObjectId(input.id)
      ? new mongoose.Types.ObjectId(input.id)
      : new mongoose.Types.ObjectId();

  const conn = await ConnectionModel.create({
    _id: connId,
    ownerId,
    workspaceId: board.workspaceId,
    boardId: board._id,
    sourceNoteId: sourceNote._id,
    targetNoteId: targetNote._id,
    relationshipType: input.relationshipType,
    label: input.label,
    direction: input.direction,
    lineStyle: input.lineStyle,
    version: 1,
  });

  return toConnectionDto(conn);
}

export async function updateConnection(
  ownerId: mongoose.Types.ObjectId,
  connectionId: string,
  patch: Partial<{
    relationshipType: RelationshipType;
    label: string;
    direction: ConnectionDirection;
    lineStyle: Partial<ConnectionLineStyle>;
    expectedVersion: number;
  }>
) {
  const existing = await ConnectionModel.findOne({ _id: connectionId, ownerId }).exec();
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Connection not found');
  }

  if (patch.expectedVersion !== undefined && existing.version !== patch.expectedVersion) {
    throw new ApiError(409, 'CONFLICT', 'Connection was modified on another device', {
      serverRecord: toConnectionDto(existing),
    });
  }

  const setPayload: Record<string, unknown> = {};
  if (patch.relationshipType !== undefined) setPayload.relationshipType = patch.relationshipType;
  if (patch.label !== undefined) setPayload.label = patch.label;
  if (patch.direction !== undefined) setPayload.direction = patch.direction;
  if (patch.lineStyle !== undefined) {
    setPayload.lineStyle = {
      ...existing.lineStyle,
      ...patch.lineStyle,
    };
  }

  const updated = await ConnectionModel.findOneAndUpdate(
    { _id: existing._id, ownerId },
    { $set: setPayload, $inc: { version: 1 } },
    { new: true }
  ).exec();

  if (!updated) {
    throw new ApiError(404, 'NOT_FOUND', 'Connection not found');
  }

  return toConnectionDto(updated);
}

export async function deleteConnection(ownerId: mongoose.Types.ObjectId, connectionId: string) {
  const deleted = await ConnectionModel.findOneAndDelete({ _id: connectionId, ownerId }).exec();
  if (!deleted) {
    throw new ApiError(404, 'NOT_FOUND', 'Connection not found');
  }
}
