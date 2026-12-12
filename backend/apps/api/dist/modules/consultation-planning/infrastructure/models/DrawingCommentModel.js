import mongoose, { Schema } from 'mongoose';
const drawingCommentSchema = new Schema({
    drawingId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    versionNumber: { type: Number, required: true },
    authorUserId: { type: String, required: true },
    authorName: { type: String, required: true },
    authorRole: { type: String, enum: ['client', 'architect', 'admin'], required: true },
    commentText: { type: String, required: true },
    architectResponse: { type: String },
    respondedAt: { type: Date },
}, { timestamps: { createdAt: true, updatedAt: false } });
export const DrawingCommentModel = mongoose.models.DrawingComment ||
    mongoose.model('DrawingComment', drawingCommentSchema);
