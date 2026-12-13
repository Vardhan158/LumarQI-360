import mongoose, { Schema, Document } from 'mongoose';

export interface IOrganizationMember extends Document {
  organizationId: string;
  userId: string;
  role: 'owner' | 'admin' | 'member' | 'guest';
  status: 'active' | 'pending' | 'revoked';
  createdAt: Date;
  updatedAt: Date;
}

const organizationMemberSchema = new Schema<IOrganizationMember>(
  {
    organizationId: {
      type: String,
      required: true,
      index: true,
    },
    userId: {
      type: String,
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['owner', 'admin', 'member', 'guest'],
      default: 'member',
    },
    status: {
      type: String,
      enum: ['active', 'pending', 'revoked'],
      default: 'active',
    },
  },
  { timestamps: true }
);

organizationMemberSchema.index({ organizationId: 1, userId: 1 }, { unique: true });

export const OrganizationMember =
  (mongoose.models.OrganizationMember as mongoose.Model<IOrganizationMember> | undefined) ||
  mongoose.model<IOrganizationMember>('OrganizationMember', organizationMemberSchema);
