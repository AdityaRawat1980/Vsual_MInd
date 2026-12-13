import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import { BOARD_BACKGROUND_STYLES, THEME_MODES, type UserDto } from '@visual-mind/shared';

const userSchema = new Schema(
  {
    firebaseUid: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    displayName: { type: String, required: true, trim: true, maxlength: 120 },
    avatarUrl: { type: String, trim: true },
    preferences: {
      theme: { type: String, enum: THEME_MODES, default: 'dark' },
      defaultGrid: { type: String, enum: BOARD_BACKGROUND_STYLES, default: 'dots' },
      lastWorkspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', default: null },
      lastBoardId: { type: Schema.Types.ObjectId, ref: 'Board', default: null },
    },
  },
  { timestamps: true }
);

export type UserDoc = InferSchemaType<typeof userSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const UserModel =
  (mongoose.models.User as mongoose.Model<UserDoc> | undefined) ??
  mongoose.model<UserDoc>('User', userSchema);

export function toUserDto(doc: UserDoc): UserDto {
  return {
    id: doc._id.toString(),
    firebaseUid: doc.firebaseUid,
    email: doc.email,
    displayName: doc.displayName,
    avatarUrl: doc.avatarUrl ?? undefined,
    preferences: {
      theme: doc.preferences?.theme ?? 'dark',
      defaultGrid: doc.preferences?.defaultGrid ?? 'dots',
      lastWorkspaceId: doc.preferences?.lastWorkspaceId?.toString() ?? null,
      lastBoardId: doc.preferences?.lastBoardId?.toString() ?? null,
    },
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
