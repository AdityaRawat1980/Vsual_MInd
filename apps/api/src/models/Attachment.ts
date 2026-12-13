import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import type { AttachmentDto } from '@visual-mind/shared';

const attachmentSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    boardId: { type: Schema.Types.ObjectId, ref: 'Board', required: true },
    noteId: { type: Schema.Types.ObjectId, ref: 'Note', required: false },
    fileName: { type: String, required: true, trim: true, maxlength: 255 },
    mimeType: { type: String, required: true, trim: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    storageProvider: { type: String, enum: ['cloudinary', 'supabase', 'local'], required: true },
    storageKey: { type: String, required: true },
    url: { type: String, required: true },
    thumbnailUrl: { type: String },
    metadata: {
      width: { type: Number },
      height: { type: Number },
      pageCount: { type: Number },
      durationSec: { type: Number },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

attachmentSchema.index({ ownerId: 1, noteId: 1 });
attachmentSchema.index({ ownerId: 1, fileName: 1 });

export type AttachmentDoc = InferSchemaType<typeof attachmentSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
};

export const AttachmentModel =
  (mongoose.models.Attachment as mongoose.Model<AttachmentDoc> | undefined) ??
  mongoose.model<AttachmentDoc>('Attachment', attachmentSchema);

export function toAttachmentDto(doc: AttachmentDoc): AttachmentDto {
  return {
    id: doc._id.toString(),
    ownerId: doc.ownerId.toString(),
    workspaceId: doc.workspaceId.toString(),
    boardId: doc.boardId.toString(),
    noteId: doc.noteId?.toString(),
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    storageProvider: doc.storageProvider,
    storageKey: doc.storageKey,
    url: doc.url,
    thumbnailUrl: doc.thumbnailUrl ?? undefined,
    metadata: doc.metadata
      ? {
          width: doc.metadata.width ?? undefined,
          height: doc.metadata.height ?? undefined,
          pageCount: doc.metadata.pageCount ?? undefined,
          durationSec: doc.metadata.durationSec ?? undefined,
        }
      : undefined,
    createdAt: doc.createdAt.toISOString(),
  };
}
