import mongoose, { Schema } from 'mongoose';
const roomRequirementSchema = new Schema({
    projectId: { type: String, required: true, index: true },
    roomName: { type: String, required: true },
    measurements: { type: String, required: true },
    functionalSpecs: { type: String, required: true },
    preferences: { type: String, required: true },
}, { timestamps: false });
export const RoomRequirementModel = mongoose.models.RoomRequirement ||
    mongoose.model('RoomRequirement', roomRequirementSchema);
