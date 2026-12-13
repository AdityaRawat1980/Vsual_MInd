import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import type { WorkspaceDto } from '@visual-mind/shared';

const workspaceSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500 },
    icon: { type: String, trim: true, maxlength: 32 },
    color: { type: String, default: '#E5B84B' },
    isArchived: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

workspaceSchema.index({ ownerId: 1, isArchived: 1, sortOrder: 1 });

export type WorkspaceDoc = InferSchemaType<typeof workspaceSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const WorkspaceModel =
  (mongoose.models.Workspace as mongoose.Model<WorkspaceDoc> | undefined) ??
  mongoose.model<WorkspaceDoc>('Workspace', workspaceSchema);

export function toWorkspaceDto(doc: WorkspaceDoc, boardCount?: number): WorkspaceDto {
  return {
    id: doc._id.toString(),
    ownerId: doc.ownerId.toString(),
    name: doc.name,
    description: doc.description ?? undefined,
    icon: doc.icon ?? undefined,
    color: doc.color,
    isArchived: doc.isArchived,
    sortOrder: doc.sortOrder,
    ...(boardCount !== undefined ? { boardCount } : {}),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
