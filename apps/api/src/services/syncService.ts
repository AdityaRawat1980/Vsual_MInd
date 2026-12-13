import mongoose from 'mongoose';
import {
  isValidObjectId,
  type BatchSyncRequest,
  type BatchSyncResponse,
  type ConnectionDto,
  type NoteDto,
  type SyncConflict,
} from '@visual-mind/shared';
import { ApiError } from '../middleware/errorHandler.js';
import {
  BoardModel,
  ConnectionModel,
  NoteModel,
  toConnectionDto,
  toNoteDto,
} from '../models/index.js';
import { emitBoardSynced } from '../realtime/socketHub.js';

export async function applyBatchSync(
  ownerId: mongoose.Types.ObjectId,
  boardId: string,
  payload: BatchSyncRequest,
  senderSocketId?: string
): Promise<BatchSyncResponse> {
  const board = await BoardModel.findOne({ _id: boardId, ownerId, isArchived: false }).exec();
  if (!board) {
    throw new ApiError(404, 'NOT_FOUND', 'Board not found');
  }

  if (payload.viewport) {
    await BoardModel.updateOne(
      { _id: board._id, ownerId },
      { $set: { viewport: payload.viewport } }
    );
  }

  const appliedNotes: NoteDto[] = [];
  const deletedNoteIds: string[] = [];
  const appliedConnections: ConnectionDto[] = [];
  const deletedConnectionIds: string[] = [];
  const conflicts: SyncConflict[] = [];

  for (const mutation of payload.notesUpserted ?? []) {
    if (!isValidObjectId(mutation.id)) continue;
    const noteObjectId = new mongoose.Types.ObjectId(mutation.id);
    const existing = await NoteModel.findOne({ _id: noteObjectId, ownerId }).exec();

    if (!existing) {
      const created = await NoteModel.create({
        _id: noteObjectId,
        ownerId,
        workspaceId: board.workspaceId,
        boardId: board._id,
        panelType: mutation.patch.panelType ?? 'rich_text',
        title: mutation.patch.title ?? 'Untitled Note',
        content: mutation.patch.content ?? {},
        plainText: mutation.patch.plainText ?? '',
        geometry: mutation.patch.geometry ?? { x: 0, y: 0, width: 340, height: 260, zIndex: 1 },
        style: mutation.patch.style ?? { backgroundColor: '#141D1A' },
        isCollapsed: mutation.patch.isCollapsed ?? false,
        isPinned: mutation.patch.isPinned ?? false,
        groupId: mutation.patch.groupId ?? null,
        tags: mutation.patch.tags ?? [],
        attachmentIds: (mutation.patch.attachmentIds ?? [])
          .filter(isValidObjectId)
          .map((id) => new mongoose.Types.ObjectId(id)),
        version: 1,
        deletedAt: null,
      });
      appliedNotes.push(toNoteDto(created));
      continue;
    }

    if (mutation.expectedVersion !== undefined && existing.version !== mutation.expectedVersion) {
      conflicts.push({
        entityType: 'note',
        id: existing._id.toString(),
        serverRecord: toNoteDto(existing),
        clientPatch: mutation.patch as Record<string, unknown>,
      });
      continue;
    }

    const { attachmentIds, ...restPatch } = mutation.patch;
    const setFields: Record<string, unknown> = { ...restPatch, deletedAt: null };
    if (attachmentIds) {
      setFields.attachmentIds = attachmentIds
        .filter(isValidObjectId)
        .map((id) => new mongoose.Types.ObjectId(id));
    }

    const updated = await NoteModel.findOneAndUpdate(
      { _id: existing._id, ownerId },
      { $set: setFields, $inc: { version: 1 } },
      { new: true }
    ).exec();

    if (updated) {
      appliedNotes.push(toNoteDto(updated));
    }
  }

  for (const noteId of payload.notesDeleted ?? []) {
    if (!isValidObjectId(noteId)) continue;
    const res = await NoteModel.updateOne(
      { _id: noteId, ownerId, boardId: board._id, deletedAt: null },
      { $set: { deletedAt: new Date() }, $inc: { version: 1 } }
    );
    if (res.modifiedCount > 0) {
      deletedNoteIds.push(noteId);
      const removedConns = await ConnectionModel.find({
        ownerId,
        boardId: board._id,
        $or: [{ sourceNoteId: noteId }, { targetNoteId: noteId }],
      })
        .select('_id')
        .exec();
      if (removedConns.length > 0) {
        await ConnectionModel.deleteMany({
          _id: { $in: removedConns.map((c) => c._id) },
          ownerId,
        });
        deletedConnectionIds.push(...removedConns.map((c) => c._id.toString()));
      }
    }
  }

  for (const mutation of payload.connectionsUpserted ?? []) {
    if (!isValidObjectId(mutation.id)) continue;
    const connId = new mongoose.Types.ObjectId(mutation.id);
    const existing = await ConnectionModel.findOne({ _id: connId, ownerId }).exec();

    if (!existing) {
      if (
        !mutation.patch.sourceNoteId ||
        !mutation.patch.targetNoteId ||
        mutation.patch.sourceNoteId === mutation.patch.targetNoteId ||
        !isValidObjectId(mutation.patch.sourceNoteId) ||
        !isValidObjectId(mutation.patch.targetNoteId)
      ) {
        continue;
      }

      const [srcExists, tgtExists] = await Promise.all([
        NoteModel.exists({
          _id: mutation.patch.sourceNoteId,
          ownerId,
          boardId: board._id,
          deletedAt: null,
        }),
        NoteModel.exists({
          _id: mutation.patch.targetNoteId,
          ownerId,
          boardId: board._id,
          deletedAt: null,
        }),
      ]);

      if (!srcExists || !tgtExists) continue;

      const created = await ConnectionModel.create({
        _id: connId,
        ownerId,
        workspaceId: board.workspaceId,
        boardId: board._id,
        sourceNoteId: mutation.patch.sourceNoteId,
        targetNoteId: mutation.patch.targetNoteId,
        relationshipType: mutation.patch.relationshipType ?? 'related_to',
        label: mutation.patch.label ?? '',
        direction: mutation.patch.direction ?? 'directed',
        lineStyle: mutation.patch.lineStyle ?? {
          curveType: 'curved',
          strokeStyle: 'solid',
          color: '#34D399',
          strokeWidth: 2,
        },
        version: 1,
      });
      appliedConnections.push(toConnectionDto(created));
      continue;
    }

    if (mutation.expectedVersion !== undefined && existing.version !== mutation.expectedVersion) {
      conflicts.push({
        entityType: 'connection',
        id: existing._id.toString(),
        serverRecord: toConnectionDto(existing),
        clientPatch: mutation.patch as Record<string, unknown>,
      });
      continue;
    }

    const updated = await ConnectionModel.findOneAndUpdate(
      { _id: existing._id, ownerId },
      {
        $set: {
          ...(mutation.patch.relationshipType !== undefined
            ? { relationshipType: mutation.patch.relationshipType }
            : {}),
          ...(mutation.patch.label !== undefined ? { label: mutation.patch.label } : {}),
          ...(mutation.patch.direction !== undefined
            ? { direction: mutation.patch.direction }
            : {}),
          ...(mutation.patch.lineStyle !== undefined
            ? { lineStyle: { ...existing.lineStyle, ...mutation.patch.lineStyle } }
            : {}),
        },
        $inc: { version: 1 },
      },
      { new: true }
    ).exec();

    if (updated) {
      appliedConnections.push(toConnectionDto(updated));
    }
  }

  for (const connId of payload.connectionsDeleted ?? []) {
    if (!isValidObjectId(connId)) continue;
    const deleted = await ConnectionModel.findOneAndDelete({
      _id: connId,
      ownerId,
      boardId: board._id,
    }).exec();
    if (deleted) {
      deletedConnectionIds.push(connId);
    }
  }

  const response: BatchSyncResponse = {
    appliedNotes,
    deletedNoteIds,
    appliedConnections,
    deletedConnectionIds,
    conflicts,
    serverTimestamp: new Date().toISOString(),
  };

  if (
    appliedNotes.length > 0 ||
    deletedNoteIds.length > 0 ||
    appliedConnections.length > 0 ||
    deletedConnectionIds.length > 0
  ) {
    emitBoardSynced(
      board._id.toString(),
      {
        boardId: board._id.toString(),
        notesUpserted: appliedNotes,
        notesDeleted: deletedNoteIds,
        connectionsUpserted: appliedConnections,
        connectionsDeleted: deletedConnectionIds,
        senderSocketId,
      },
      senderSocketId
    );
  }

  return response;
}
