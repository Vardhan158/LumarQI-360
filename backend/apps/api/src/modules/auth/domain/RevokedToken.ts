import mongoose, { Schema, Document } from 'mongoose';

export interface IRevokedToken extends Document {
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  createdAt: Date;
}

const revokedTokenSchema = new Schema<IRevokedToken>(
  {
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: String,
      required: true,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }, // TTL Index: MongoDB automatically purges expired revoked tokens
    },
  },
  {
    timestamps: true,
  },
);

export const RevokedToken =
  (mongoose.models.RevokedToken as mongoose.Model<IRevokedToken> | undefined) ||
  mongoose.model<IRevokedToken>('RevokedToken', revokedTokenSchema);
