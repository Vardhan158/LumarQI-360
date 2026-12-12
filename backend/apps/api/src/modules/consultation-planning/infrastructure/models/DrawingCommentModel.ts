import mongoose, { Schema, type Document } from 'mongoose';

export interface DrawingCommentDocument extends Document {
  drawingId: string;
  projectId: string;
  versionNumber: number;
  authorUserId: string;
  authorName: string;
  authorRole: 'client' | 'architect' | 'admin';
  commentText: string;
  architectResponse?: string;
  respondedAt?: Date;
  createdAt: Date;
}

const drawingCommentSchema = new Schema<DrawingCommentDocument>(
  {
    drawingId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    versionNumber: { type: Number, required: true },
    authorUserId: { type: String, required: true },
    authorName: { type: String, required: true },
    authorRole: { type: String, enum: ['client', 'architect', 'admin'], required: true },
    commentText: { type: String, required: true },
    architectResponse: { type: String },
    respondedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const DrawingCommentModel =
  (mongoose.models.DrawingComment as mongoose.Model<DrawingCommentDocument>) ||
  mongoose.model<DrawingCommentDocument>('DrawingComment', drawingCommentSchema);
