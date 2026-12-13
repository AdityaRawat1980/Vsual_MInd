import mongoose from 'mongoose';
import type { PanelType } from '@visual-mind/shared';
import { ApiError } from '../middleware/errorHandler.js';
import {
  AttachmentModel,
  BoardModel,
  ConnectionModel,
  NoteModel,
  toNoteDto,
} from '../models/index.js';

export async function globalSearch(
  ownerId: mongoose.Types.ObjectId,
  params: {
    q: string;
    workspaceId?: string;
    panelType?: PanelType;
    tag?: string;
    limit: number;
  }
) {
  const filter: Record<string, unknown> = { ownerId, deletedAt: null };
  if (params.workspaceId) filter.workspaceId = new mongoose.Types.ObjectId(params.workspaceId);
  if (params.panelType) filter.panelType = params.panelType;
  if (params.tag) filter.tags = params.tag;

  const queryTerm = params.q.trim();
  if (queryTerm) {
    const escaped = queryTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');

    const matchingAttachments = await AttachmentModel.find({
      ownerId,
      fileName: regex,
      noteId: { $ne: null },
    })
      .select('noteId')
      .limit(50)
      .exec();
    const attachmentNoteIds = matchingAttachments
      .map((a) => a.noteId)
      .filter((id): id is mongoose.Types.ObjectId => Boolean(id));

    const titleMatchedNotes = await NoteModel.find({
      ownerId,
      deletedAt: null,
      title: regex,
    })
      .select('_id')
      .limit(50)
      .exec();
    const titleNoteIds = titleMatchedNotes.map((n) => n._id);

    let connectedNoteIds: mongoose.Types.ObjectId[] = [];
    if (titleNoteIds.length > 0) {
      const conns = await ConnectionModel.find({
        ownerId,
        $or: [
          { sourceNoteId: { $in: titleNoteIds } },
          { targetNoteId: { $in: titleNoteIds } },
        ],
      })
        .select('sourceNoteId targetNoteId')
        .limit(100)
        .exec();
      connectedNoteIds = conns.flatMap((c) => [c.sourceNoteId, c.targetNoteId]);
    }

    filter.$or = [
      { title: regex },
      { plainText: regex },
      { tags: regex },
      ...(attachmentNoteIds.length > 0 ? [{ _id: { $in: attachmentNoteIds } }] : []),
      ...(connectedNoteIds.length > 0 ? [{ _id: { $in: connectedNoteIds } }] : []),
    ];
  }

  const notes = await NoteModel.find(filter)
    .sort({ updatedAt: -1 })
    .limit(params.limit)
    .exec();

  return {
    results: notes.map(toNoteDto),
  };
}

export async function getBoardGraphProjection(
  ownerId: mongoose.Types.ObjectId,
  boardId: string,
  filters: { tag?: string; panelType?: PanelType }
) {
  const board = await BoardModel.findOne({ _id: boardId, ownerId, isArchived: false }).exec();
  if (!board) {
    throw new ApiError(404, 'NOT_FOUND', 'Board not found');
  }

  const noteFilter: Record<string, unknown> = { ownerId, boardId: board._id, deletedAt: null };
  if (filters.tag) noteFilter.tags = filters.tag;
  if (filters.panelType) noteFilter.panelType = filters.panelType;

  const notes = await NoteModel.find(noteFilter)
    .select('_id title panelType tags style isPinned')
    .exec();

  const noteIdSet = new Set(notes.map((n) => n._id.toString()));
  const connections = await ConnectionModel.find({ ownerId, boardId: board._id }).exec();

  const visibleEdges = connections.filter(
    (c) => noteIdSet.has(c.sourceNoteId.toString()) && noteIdSet.has(c.targetNoteId.toString())
  );

  return {
    nodes: notes.map((n) => ({
      id: n._id.toString(),
      title: n.title,
      panelType: n.panelType,
      tags: n.tags,
      color: n.style?.backgroundColor ?? '#141D1A',
      isPinned: n.isPinned,
    })),
    edges: visibleEdges.map((c) => ({
      id: c._id.toString(),
      source: c.sourceNoteId.toString(),
      target: c.targetNoteId.toString(),
      relationshipType: c.relationshipType,
      label: c.label,
      direction: c.direction,
      color: c.lineStyle?.color ?? '#34D399',
    })),
  };
}
