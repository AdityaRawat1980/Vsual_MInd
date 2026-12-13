import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import type { TagDto } from '@visual-mind/shared';

const tagSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', default: null },
    name: { type: String, required: true, trim: true, lowercase: true, maxlength: 50 },
    color: { type: String, default: '#E5B84B' },
  },
  { timestamps: true }
);

tagSchema.index({ ownerId: 1, workspaceId: 1, name: 1 }, { unique: true });

export type TagDoc = InferSchemaType<typeof tagSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const TagModel =
  (mongoose.models.Tag as mongoose.Model<TagDoc> | undefined) ??
  mongoose.model<TagDoc>('Tag', tagSchema);

export function toTagDto(doc: TagDoc): TagDto {
  return {
    id: doc._id.toString(),
    ownerId: doc.ownerId.toString(),
    workspaceId: doc.workspaceId?.toString() ?? null,
    name: doc.name,
    color: doc.color,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
