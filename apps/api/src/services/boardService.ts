import mongoose from 'mongoose';
import type { BoardBackgroundStyle, BoardViewport } from '@visual-mind/shared';
import { ApiError } from '../middleware/errorHandler.js';
import {
  AttachmentModel,
  BoardModel,
  ConnectionModel,
  NoteModel,
  TagModel,
  VersionHistoryModel,
  WorkspaceModel,
  toAttachmentDto,
  toBoardDto,
  toConnectionDto,
  toNoteDto,
  toTagDto,
} from '../models/index.js';
import { getStorageProvider } from './storageService.js';

export async function listBoardsInWorkspace(
  ownerId: mongoose.Types.ObjectId,
  workspaceId: string
) {
  const workspace = await WorkspaceModel.findOne({ _id: workspaceId, ownerId }).exec();
  if (!workspace) {
    throw new ApiError(404, 'NOT_FOUND', 'Workspace not found');
  }
  const boards = await BoardModel.find({ ownerId, workspaceId, isArchived: false })
    .sort({ updatedAt: -1 })
    .exec();
  return boards.map(toBoardDto);
}

export async function listRecentAndFavoriteBoards(ownerId: mongoose.Types.ObjectId) {
  const [recent, favorites] = await Promise.all([
    BoardModel.find({ ownerId, isArchived: false }).sort({ lastOpenedAt: -1 }).limit(10).exec(),
    BoardModel.find({ ownerId, isArchived: false, isFavorite: true })
      .sort({ updatedAt: -1 })
      .exec(),
  ]);

  return {
    recent: recent.map(toBoardDto),
    favorites: favorites.map(toBoardDto),
  };
}

export async function createBoard(
  ownerId: mongoose.Types.ObjectId,
  workspaceId: string,
  data: { title: string; description?: string; backgroundStyle: BoardBackgroundStyle }
) {
  const workspace = await WorkspaceModel.findOne({ _id: workspaceId, ownerId }).exec();
  if (!workspace) {
    throw new ApiError(404, 'NOT_FOUND', 'Workspace not found');
  }

  const board = await BoardModel.create({
    ownerId,
    workspaceId: workspace._id,
    title: data.title,
    description: data.description,
    backgroundStyle: data.backgroundStyle,
  });

  return toBoardDto(board);
}

export async function getBoardBundle(ownerId: mongoose.Types.ObjectId, boardId: string) {
  const board = await BoardModel.findOneAndUpdate(
    { _id: boardId, ownerId, isArchived: false },
    { $set: { lastOpenedAt: new Date() } },
    { new: true }
  ).exec();

  if (!board) {
    throw new ApiError(404, 'NOT_FOUND', 'Board not found');
  }

  const [notes, connections, tags, attachments] = await Promise.all([
    NoteModel.find({ ownerId, boardId: board._id, deletedAt: null }).exec(),
    ConnectionModel.find({ ownerId, boardId: board._id }).exec(),
    TagModel.find({ ownerId, $or: [{ workspaceId: board.workspaceId }, { workspaceId: null }] }).exec(),
    AttachmentModel.find({ ownerId, boardId: board._id }).exec(),
  ]);

  return {
    board: toBoardDto(board),
    notes: notes.map(toNoteDto),
    connections: connections.map(toConnectionDto),
    tags: tags.map(toTagDto),
    attachments: attachments.map(toAttachmentDto),
  };
}

export async function updateBoard(
  ownerId: mongoose.Types.ObjectId,
  boardId: string,
  patch: Partial<{
    title: string;
    description: string;
    isFavorite: boolean;
    isArchived: boolean;
    backgroundStyle: BoardBackgroundStyle;
    viewport: BoardViewport;
  }>
) {
  const updated = await BoardModel.findOneAndUpdate(
    { _id: boardId, ownerId },
    { $set: patch, $inc: { version: 1 } },
    { new: true }
  ).exec();

  if (!updated) {
    throw new ApiError(404, 'NOT_FOUND', 'Board not found');
  }
  return toBoardDto(updated);
}

export async function duplicateBoard(ownerId: mongoose.Types.ObjectId, boardId: string) {
  const sourceBoard = await BoardModel.findOne({ _id: boardId, ownerId }).exec();
  if (!sourceBoard) {
    throw new ApiError(404, 'NOT_FOUND', 'Board not found');
  }

  const clonedBoard = await BoardModel.create({
    ownerId,
    workspaceId: sourceBoard.workspaceId,
    title: `${sourceBoard.title} (Copy)`,
    description: sourceBoard.description,
    isFavorite: false,
    backgroundStyle: sourceBoard.backgroundStyle,
    viewport: sourceBoard.viewport,
  });

  const sourceNotes = await NoteModel.find({
    ownerId,
    boardId: sourceBoard._id,
    deletedAt: null,
  }).exec();

  const noteIdMap = new Map<string, mongoose.Types.ObjectId>();
  const clonedNotesPayload = sourceNotes.map((note) => {
    const newId = new mongoose.Types.ObjectId();
    noteIdMap.set(note._id.toString(), newId);
    return {
      _id: newId,
      ownerId,
      workspaceId: sourceBoard.workspaceId,
      boardId: clonedBoard._id,
      panelType: note.panelType,
      title: note.title,
      content: note.content,
      plainText: note.plainText,
      geometry: note.geometry,
      style: note.style,
      isCollapsed: note.isCollapsed,
      isPinned: note.isPinned,
      groupId: note.groupId,
      tags: note.tags,
      attachmentIds: note.attachmentIds,
      version: 1,
      deletedAt: null,
    };
  });

  if (clonedNotesPayload.length > 0) {
    await NoteModel.insertMany(clonedNotesPayload);
  }

  const sourceConnections = await ConnectionModel.find({
    ownerId,
    boardId: sourceBoard._id,
  }).exec();

  const clonedConnectionsPayload = sourceConnections
    .map((conn) => {
      const mappedSource = noteIdMap.get(conn.sourceNoteId.toString());
      const mappedTarget = noteIdMap.get(conn.targetNoteId.toString());
      if (!mappedSource || !mappedTarget) return null;
      return {
        ownerId,
        workspaceId: sourceBoard.workspaceId,
        boardId: clonedBoard._id,
        sourceNoteId: mappedSource,
        targetNoteId: mappedTarget,
        relationshipType: conn.relationshipType,
        label: conn.label,
        direction: conn.direction,
        lineStyle: conn.lineStyle,
        version: 1,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (clonedConnectionsPayload.length > 0) {
    await ConnectionModel.insertMany(clonedConnectionsPayload);
  }

  return toBoardDto(clonedBoard);
}

export async function deleteBoard(ownerId: mongoose.Types.ObjectId, boardId: string) {
  const board = await BoardModel.findOne({ _id: boardId, ownerId }).exec();
  if (!board) {
    throw new ApiError(404, 'NOT_FOUND', 'Board not found');
  }

  const attachments = await AttachmentModel.find({ ownerId, boardId: board._id }).exec();
  const storage = getStorageProvider();
  await Promise.all(attachments.map((att) => storage.delete(att.storageKey)));

  await Promise.all([
    AttachmentModel.deleteMany({ ownerId, boardId: board._id }),
    VersionHistoryModel.deleteMany({ ownerId, boardId: board._id }),
    ConnectionModel.deleteMany({ ownerId, boardId: board._id }),
    NoteModel.deleteMany({ ownerId, boardId: board._id }),
    BoardModel.deleteOne({ _id: board._id, ownerId }),
  ]);
}
