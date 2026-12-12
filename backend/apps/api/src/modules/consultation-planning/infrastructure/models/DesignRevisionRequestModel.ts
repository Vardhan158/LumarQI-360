import mongoose, { Schema, type Document } from 'mongoose';

export interface DesignRevisionRequestDocument extends Document {
  drawingId: string;
  projectId: string;
  requestedByUserId: string;
  versionNumber: number;
  reason: string;
  impactDescription?: string;
  scopeImpact?: boolean;
  budgetImpact?: boolean;
  scheduleImpact?: boolean;
  permitImpact?: boolean;
  changeApprovalStatus: 'pending' | 'approved' | 'rejected';
  changeApprovalBlocked: boolean;
  status: 'pending' | 'addressed' | 'rejected';
  addressedInVersionNumber?: number;
  createdAt: Date;
  updatedAt: Date;
}

const designRevisionRequestSchema = new Schema<DesignRevisionRequestDocument>(
  {
    drawingId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    requestedByUserId: { type: String, required: true },
    versionNumber: { type: Number, required: true },
    reason: { type: String, required: true },
    impactDescription: { type: String },
    scopeImpact: { type: Boolean, default: false },
    budgetImpact: { type: Boolean, default: false },
    scheduleImpact: { type: Boolean, default: false },
    permitImpact: { type: Boolean, default: false },
    changeApprovalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    changeApprovalBlocked: { type: Boolean, default: false },
    status: { type: String, enum: ['pending', 'addressed', 'rejected'], default: 'pending', index: true },
    addressedInVersionNumber: { type: Number },
  },
  { timestamps: true }
);

export const DesignRevisionRequestModel =
  (mongoose.models.DesignRevisionRequest as mongoose.Model<DesignRevisionRequestDocument>) ||
  mongoose.model<DesignRevisionRequestDocument>('DesignRevisionRequest', designRevisionRequestSchema);
