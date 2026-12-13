import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import { PANEL_TYPES, type NoteContent, type NoteDto } from '@visual-mind/shared';

const noteSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    boardId: { type: Schema.Types.ObjectId, ref: 'Board', required: true },
    panelType: { type: String, enum: PANEL_TYPES, required: true, default: 'rich_text' },
    title: { type: String, trim: true, maxlength: 200, default: 'Untitled Note' },
    content: { type: Schema.Types.Mixed, default: {} },
    plainText: { type: String, maxlength: 200000, default: '' },
    geometry: {
      x: { type: Number, required: true, default: 0 },
      y: { type: Number, required: true, default: 0 },
      width: { type: Number, required: true, default: 340 },
      height: { type: Number, required: true, default: 260 },
      zIndex: { type: Number, default: 1 },
      rotation: { type: Number, default: 0 },
    },
    style: {
      backgroundColor: { type: String, default: '#141D1A' },
      borderColor: { type: String },
      textColor: { type: String },
    },
    isCollapsed: { type: Boolean, default: false },
    isPinned: { type: Boolean, default: false },
    groupId: { type: String, default: null },
    tags: [{ type: String, trim: true, maxlength: 50 }],
    attachmentIds: [{ type: Schema.Types.ObjectId, ref: 'Attachment' }],
    version: { type: Number, default: 1 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

noteSchema.index({ ownerId: 1, boardId: 1, deletedAt: 1 });
noteSchema.index({ ownerId: 1, workspaceId: 1, panelType: 1 });
noteSchema.index({ ownerId: 1, tags: 1 });
noteSchema.index({ title: 'text', plainText: 'text', tags: 'text' });

export type NoteDoc = InferSchemaType<typeof noteSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const NoteModel =
  (mongoose.models.Note as mongoose.Model<NoteDoc> | undefined) ??
  mongoose.model<NoteDoc>('Note', noteSchema);

export function toNoteDto(doc: NoteDoc): NoteDto {
  return {
    id: doc._id.toString(),
    ownerId: doc.ownerId.toString(),
    workspaceId: doc.workspaceId.toString(),
    boardId: doc.boardId.toString(),
    panelType: doc.panelType,
    title: doc.title,
    content: (doc.content ?? {}) as NoteContent,
    plainText: doc.plainText ?? '',
    geometry: {
      x: doc.geometry?.x ?? 0,
      y: doc.geometry?.y ?? 0,
      width: doc.geometry?.width ?? 340,
      height: doc.geometry?.height ?? 260,
      zIndex: doc.geometry?.zIndex ?? 1,
      rotation: doc.geometry?.rotation ?? 0,
    },
    style: {
      backgroundColor: doc.style?.backgroundColor ?? '#141D1A',
      borderColor: doc.style?.borderColor ?? undefined,
      textColor: doc.style?.textColor ?? undefined,
    },
    isCollapsed: doc.isCollapsed,
    isPinned: doc.isPinned,
    groupId: doc.groupId ?? null,
    tags: doc.tags ?? [],
    attachmentIds: (doc.attachmentIds ?? []).map((id) => id.toString()),
    version: doc.version,
    deletedAt: doc.deletedAt ? doc.deletedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
