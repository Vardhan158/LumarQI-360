import mongoose, { Schema, type Document } from 'mongoose';
import type { ChangeOrderStatus } from '../../domain/types.js';

export interface ChangeOrderDocument extends Document {
  changeOrderCode: string;
  tenantId: string;
  projectId: string;
  designRevisionRequestId?: string;
  designVersionNumber?: number;
  title: string;
  description: string;
  reason: string;
  costImpactAmount: number;
  materialCostImpact: number;
  labourCostImpact: number;
  taxImpact: number;
  scheduleImpactDays: number;
  revisedCompletionDate?: Date;
  scopeImpact?: boolean;
  permitImpact?: boolean;
  customerApprovalStatus: 'pending' | 'approved' | 'rejected';
  professionalApprovalStatus: 'pending' | 'approved' | 'rejected' | 'not_required';
  statutoryApprovalStatus: 'pending' | 'approved' | 'rejected' | 'not_required';
  status: ChangeOrderStatus;
  changeApprovalBlocked: boolean;
  approvedByUserId?: string;
  approvedAt?: Date;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const changeOrderSchema = new Schema<ChangeOrderDocument>(
  {
    changeOrderCode: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    designRevisionRequestId: { type: String, index: true },
    designVersionNumber: { type: Number },
    title: { type: String, required: true },
    description: { type: String, required: true },
    reason: { type: String, required: true },
    costImpactAmount: { type: Number, required: true, default: 0 },
    materialCostImpact: { type: Number, default: 0 },
    labourCostImpact: { type: Number, default: 0 },
    taxImpact: { type: Number, default: 0 },
    scheduleImpactDays: { type: Number, default: 0 },
    revisedCompletionDate: { type: Date },
    scopeImpact: { type: Boolean, default: false },
    permitImpact: { type: Boolean, default: false },
    customerApprovalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    professionalApprovalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'not_required'],
      default: 'not_required',
      index: true,
    },
    statutoryApprovalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'not_required'],
      default: 'not_required',
      index: true,
    },
    status: {
      type: String,
      enum: ['draft', 'pending_customer_review', 'approved', 'rejected', 'cancelled'],
      default: 'pending_customer_review',
      index: true,
    },
    changeApprovalBlocked: { type: Boolean, default: false },
    approvedByUserId: { type: String },
    approvedAt: { type: Date },
    rejectionReason: { type: String },
  },
  { timestamps: true }
);

changeOrderSchema.index(
  { projectId: 1, designRevisionRequestId: 1 },
  {
    unique: true,
    partialFilterExpression: { designRevisionRequestId: { $exists: true } },
  }
);

export const ChangeOrderModel =
  (mongoose.models.ChangeOrder as mongoose.Model<ChangeOrderDocument>) ||
  mongoose.model<ChangeOrderDocument>('ChangeOrder', changeOrderSchema);
