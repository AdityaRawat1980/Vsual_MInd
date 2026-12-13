import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import type { NoteContent, VersionHistoryDto } from '@visual-mind/shared';

const versionHistorySchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    boardId: { type: Schema.Types.ObjectId, ref: 'Board', required: true },
    noteId: { type: Schema.Types.ObjectId, ref: 'Note', required: true },
    versionNumber: { type: Number, required: true, min: 1 },
    title: { type: String, required: true },
    content: { type: Schema.Types.Mixed, default: {} },
    geometry: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
      width: { type: Number, required: true },
      height: { type: Number, required: true },
      zIndex: { type: Number, default: 1 },
      rotation: { type: Number, default: 0 },
    },
    changeSummary: { type: String, default: 'autosave' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

versionHistorySchema.index({ ownerId: 1, noteId: 1, versionNumber: -1 });

export type VersionHistoryDoc = InferSchemaType<typeof versionHistorySchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
};

export const VersionHistoryModel =
  (mongoose.models.VersionHistory as mongoose.Model<VersionHistoryDoc> | undefined) ??
  mongoose.model<VersionHistoryDoc>('VersionHistory', versionHistorySchema);

export function toVersionHistoryDto(doc: VersionHistoryDoc): VersionHistoryDto {
  return {
    id: doc._id.toString(),
    ownerId: doc.ownerId.toString(),
    boardId: doc.boardId.toString(),
    noteId: doc.noteId.toString(),
    versionNumber: doc.versionNumber,
    title: doc.title,
    content: (doc.content ?? {}) as NoteContent,
    geometry: {
      x: doc.geometry?.x ?? 0,
      y: doc.geometry?.y ?? 0,
      width: doc.geometry?.width ?? 340,
      height: doc.geometry?.height ?? 260,
      zIndex: doc.geometry?.zIndex ?? 1,
      rotation: doc.geometry?.rotation ?? 0,
    },
    changeSummary: doc.changeSummary,
    createdAt: doc.createdAt.toISOString(),
  };
}
