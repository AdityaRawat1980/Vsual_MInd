import mongoose from 'mongoose';
import { isValidObjectId, type NoteContent, type NoteGeometry } from '@visual-mind/shared';
import { ApiError } from '../middleware/errorHandler.js';
import {
  BoardModel,
  ConnectionModel,
  NoteModel,
  VersionHistoryModel,
  toNoteDto,
  toVersionHistoryDto,
} from '../models/index.js';

export async function recordNoteVersion(
  note: {
    _id: mongoose.Types.ObjectId;
    ownerId: mongoose.Types.ObjectId;
    boardId: mongoose.Types.ObjectId;
    version: number;
    title: string;
    content: unknown;
    geometry: NoteGeometry;
  },
  changeSummary: string
) {
  await VersionHistoryModel.create({
    ownerId: note.ownerId,
    boardId: note.boardId,
    noteId: note._id,
    versionNumber: note.version,
    title: note.title,
    content: note.content,
    geometry: note.geometry,
    changeSummary,
  });
}

export async function createNote(
  ownerId: mongoose.Types.ObjectId,
  boardId: string,
  input: {
    id?: string;
    panelType: string;
    title: string;
    content: Record<string, unknown>;
    plainText: string;
    geometry: NoteGeometry;
    style: { backgroundColor: string; borderColor?: string; textColor?: string };
    isCollapsed: boolean;
    isPinned: boolean;
    groupId?: string | null;
    tags: string[];
    attachmentIds: string[];
  }
) {
  const board = await BoardModel.findOne({ _id: boardId, ownerId, isArchived: false }).exec();
  if (!board) {
    throw new ApiError(404, 'NOT_FOUND', 'Board not found');
  }

  const noteId =
    input.id && isValidObjectId(input.id)
      ? new mongoose.Types.ObjectId(input.id)
      : new mongoose.Types.ObjectId();

  const note = await NoteModel.create({
    _id: noteId,
    ownerId,
    workspaceId: board.workspaceId,
    boardId: board._id,
    panelType: input.panelType,
    title: input.title,
    content: input.content,
    plainText: input.plainText,
    geometry: input.geometry,
    style: input.style,
    isCollapsed: input.isCollapsed,
    isPinned: input.isPinned,
    groupId: input.groupId ?? null,
    tags: input.tags,
    attachmentIds: input.attachmentIds
      .filter(isValidObjectId)
      .map((id) => new mongoose.Types.ObjectId(id)),
    version: 1,
  });

  await recordNoteVersion(
    {
      _id: note._id,
      ownerId: note.ownerId,
      boardId: note.boardId,
      version: note.version,
      title: note.title,
      content: note.content,
      geometry: note.geometry as NoteGeometry,
    },
    'created'
  );

  return toNoteDto(note);
}

export async function updateNote(
  ownerId: mongoose.Types.ObjectId,
  noteId: string,
  patch: Partial<{
    panelType: string;
    title: string;
    content: NoteContent;
    plainText: string;
    geometry: NoteGeometry;
    style: { backgroundColor: string; borderColor?: string; textColor?: string };
    isCollapsed: boolean;
    isPinned: boolean;
    groupId: string | null;
    tags: string[];
    attachmentIds: string[];
    expectedVersion: number;
  }>
) {
  const existing = await NoteModel.findOne({ _id: noteId, ownerId, deletedAt: null }).exec();
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Note not found');
  }

  if (patch.expectedVersion !== undefined && existing.version !== patch.expectedVersion) {
    throw new ApiError(409, 'CONFLICT', 'Note was modified on another device', {
      serverRecord: toNoteDto(existing),
    });
  }

  const { expectedVersion: _ignored, attachmentIds, ...rest } = patch;
  const setPayload: Record<string, unknown> = { ...rest };
  if (attachmentIds) {
    setPayload.attachmentIds = attachmentIds
      .filter(isValidObjectId)
      .map((id) => new mongoose.Types.ObjectId(id));
  }

  const contentChanged =
    patch.title !== undefined || patch.content !== undefined || patch.plainText !== undefined;

  const updated = await NoteModel.findOneAndUpdate(
    { _id: existing._id, ownerId },
    { $set: setPayload, $inc: { version: 1 } },
    { new: true }
  ).exec();

  if (!updated) {
    throw new ApiError(404, 'NOT_FOUND', 'Note not found');
  }

  if (contentChanged) {
    await recordNoteVersion(
      {
        _id: updated._id,
        ownerId: updated.ownerId,
        boardId: updated.boardId,
        version: updated.version,
        title: updated.title,
        content: updated.content,
        geometry: updated.geometry as NoteGeometry,
      },
      'autosave'
    );
  }

  return toNoteDto(updated);
}

export async function deleteNote(ownerId: mongoose.Types.ObjectId, noteId: string) {
  const note = await NoteModel.findOne({ _id: noteId, ownerId, deletedAt: null }).exec();
  if (!note) {
    throw new ApiError(404, 'NOT_FOUND', 'Note not found');
  }

  await Promise.all([
    NoteModel.updateOne(
      { _id: note._id, ownerId },
      { $set: { deletedAt: new Date() }, $inc: { version: 1 } }
    ),
    ConnectionModel.deleteMany({
      ownerId,
      $or: [{ sourceNoteId: note._id }, { targetNoteId: note._id }],
    }),
  ]);
}

export async function listNoteVersions(ownerId: mongoose.Types.ObjectId, noteId: string) {
  const note = await NoteModel.findOne({ _id: noteId, ownerId }).select('_id').exec();
  if (!note) {
    throw new ApiError(404, 'NOT_FOUND', 'Note not found');
  }
  const versions = await VersionHistoryModel.find({ ownerId, noteId: note._id })
    .sort({ versionNumber: -1 })
    .limit(50)
    .exec();
  return versions.map(toVersionHistoryDto);
}

export async function restoreNoteVersion(
  ownerId: mongoose.Types.ObjectId,
  noteId: string,
  versionId: string
) {
  const [note, targetVersion] = await Promise.all([
    NoteModel.findOne({ _id: noteId, ownerId, deletedAt: null }).exec(),
    VersionHistoryModel.findOne({ _id: versionId, ownerId, noteId }).exec(),
  ]);

  if (!note || !targetVersion) {
    throw new ApiError(404, 'NOT_FOUND', 'Note or version snapshot not found');
  }

  await recordNoteVersion(
    {
      _id: note._id,
      ownerId: note.ownerId,
      boardId: note.boardId,
      version: note.version,
      title: note.title,
      content: note.content,
      geometry: note.geometry as NoteGeometry,
    },
    'pre_restore_backup'
  );

  const restored = await NoteModel.findOneAndUpdate(
    { _id: note._id, ownerId },
    {
      $set: {
        title: targetVersion.title,
        content: targetVersion.content,
        geometry: targetVersion.geometry,
      },
      $inc: { version: 1 },
    },
    { new: true }
  ).exec();

  if (!restored) {
    throw new ApiError(404, 'NOT_FOUND', 'Note not found');
  }

  await recordNoteVersion(
    {
      _id: restored._id,
      ownerId: restored.ownerId,
      boardId: restored.boardId,
      version: restored.version,
      title: restored.title,
      content: restored.content,
      geometry: restored.geometry as NoteGeometry,
    },
    `restored_v${targetVersion.versionNumber}`
  );

  return toNoteDto(restored);
}
