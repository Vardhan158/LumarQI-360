import mongoose, { Schema, type Document } from 'mongoose';

export interface RoomRequirementDocument extends Document {
  projectId: string;
  roomName: string;
  measurements: string;
  functionalSpecs: string;
  preferences: string;
}

const roomRequirementSchema = new Schema<RoomRequirementDocument>(
  {
    projectId: { type: String, required: true, index: true },
    roomName: { type: String, required: true },
    measurements: { type: String, required: true },
    functionalSpecs: { type: String, required: true },
    preferences: { type: String, required: true },
  },
  { timestamps: false }
);

export const RoomRequirementModel =
  (mongoose.models.RoomRequirement as mongoose.Model<RoomRequirementDocument>) ||
  mongoose.model<RoomRequirementDocument>('RoomRequirement', roomRequirementSchema);
