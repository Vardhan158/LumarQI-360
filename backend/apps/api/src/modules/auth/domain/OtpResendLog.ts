import mongoose, { Schema, Document } from 'mongoose';

export interface IOtpResendLog extends Document {
  email: string;
  purpose: string;
  createdAt: Date;
  expiresAt: Date;
}

const otpResendLogSchema = new Schema<IOtpResendLog>(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    purpose: {
      type: String,
      required: true,
      default: 'account_verification',
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }, // TTL index retains logs for full 1-hour rate limit window
    },
  },
  {
    timestamps: true,
  },
);

otpResendLogSchema.index({ email: 1, purpose: 1, createdAt: 1 });

export const OtpResendLog =
  (mongoose.models.OtpResendLog as mongoose.Model<IOtpResendLog> | undefined) ||
  mongoose.model<IOtpResendLog>('OtpResendLog', otpResendLogSchema);
