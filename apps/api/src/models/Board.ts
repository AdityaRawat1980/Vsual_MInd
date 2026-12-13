import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import { BOARD_BACKGROUND_STYLES, type BoardDto } from '@visual-mind/shared';

const boardSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 500 },
    isFavorite: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false },
    lastOpenedAt: { type: Date, default: () => new Date() },
    viewport: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
      zoom: { type: Number, default: 1 },
    },
    backgroundStyle: { type: String, enum: BOARD_BACKGROUND_STYLES, default: 'dots' },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

boardSchema.index({ ownerId: 1, workspaceId: 1, isArchived: 1 });
boardSchema.index({ ownerId: 1, isFavorite: 1 });
boardSchema.index({ ownerId: 1, lastOpenedAt: -1 });

export type BoardDoc = InferSchemaType<typeof boardSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const BoardModel =
  (mongoose.models.Board as mongoose.Model<BoardDoc> | undefined) ??
  mongoose.model<BoardDoc>('Board', boardSchema);

export function toBoardDto(doc: BoardDoc): BoardDto {
  return {
    id: doc._id.toString(),
    ownerId: doc.ownerId.toString(),
    workspaceId: doc.workspaceId.toString(),
    title: doc.title,
    description: doc.description ?? undefined,
    isFavorite: doc.isFavorite,
    isArchived: doc.isArchived,
    lastOpenedAt: doc.lastOpenedAt.toISOString(),
    viewport: {
      x: doc.viewport?.x ?? 0,
      y: doc.viewport?.y ?? 0,
      zoom: doc.viewport?.zoom ?? 1,
    },
    backgroundStyle: doc.backgroundStyle,
    version: doc.version,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
