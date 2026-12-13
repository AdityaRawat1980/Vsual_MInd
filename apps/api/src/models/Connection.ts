import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import {
  CONNECTION_DIRECTIONS,
  CURVE_TYPES,
  RELATIONSHIP_TYPES,
  STROKE_STYLES,
  type ConnectionDto,
} from '@visual-mind/shared';

const connectionSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true },
    boardId: { type: Schema.Types.ObjectId, ref: 'Board', required: true },
    sourceNoteId: { type: Schema.Types.ObjectId, ref: 'Note', required: true },
    targetNoteId: { type: Schema.Types.ObjectId, ref: 'Note', required: true },
    relationshipType: { type: String, enum: RELATIONSHIP_TYPES, default: 'related_to' },
    label: { type: String, trim: true, maxlength: 80, default: '' },
    direction: { type: String, enum: CONNECTION_DIRECTIONS, default: 'directed' },
    lineStyle: {
      curveType: { type: String, enum: CURVE_TYPES, default: 'curved' },
      strokeStyle: { type: String, enum: STROKE_STYLES, default: 'solid' },
      color: { type: String, default: '#34D399' },
      strokeWidth: { type: Number, default: 2 },
    },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

connectionSchema.index({ ownerId: 1, boardId: 1 });
connectionSchema.index({ ownerId: 1, sourceNoteId: 1 });
connectionSchema.index({ ownerId: 1, targetNoteId: 1 });

export type ConnectionDoc = InferSchemaType<typeof connectionSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const ConnectionModel =
  (mongoose.models.Connection as mongoose.Model<ConnectionDoc> | undefined) ??
  mongoose.model<ConnectionDoc>('Connection', connectionSchema);

export function toConnectionDto(doc: ConnectionDoc): ConnectionDto {
  return {
    id: doc._id.toString(),
    ownerId: doc.ownerId.toString(),
    workspaceId: doc.workspaceId.toString(),
    boardId: doc.boardId.toString(),
    sourceNoteId: doc.sourceNoteId.toString(),
    targetNoteId: doc.targetNoteId.toString(),
    relationshipType: doc.relationshipType,
    label: doc.label ?? '',
    direction: doc.direction,
    lineStyle: {
      curveType: doc.lineStyle?.curveType ?? 'curved',
      strokeStyle: doc.lineStyle?.strokeStyle ?? 'solid',
      color: doc.lineStyle?.color ?? '#34D399',
      strokeWidth: doc.lineStyle?.strokeWidth ?? 2,
    },
    version: doc.version,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
