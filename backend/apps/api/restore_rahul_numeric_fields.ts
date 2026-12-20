import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { AdminAuditLogModel } from './src/modules/admin/infrastructure/AdminAuditLogModel.js';

async function restoreRahulNumeric() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);

  const rahulUser = await User.findOne({ email: 'contractor.qa@example.com' });
  if (!rahulUser) {
    console.error('Rahul Test user account not found.');
    await mongoose.disconnect();
    return;
  }

  const cid = String(rahulUser._id);
  let rahulProfile = await ContractorProfileModel.findOne({ contractorUserId: cid });

  const prevValues = {
    experience: rahulProfile?.yearsOfExperience,
    workforce: rahulProfile?.workforceCapacity,
    maxCapacity: rahulProfile?.maxProjectCapacity,
  };

  if (rahulProfile) {
    rahulProfile.yearsOfExperience = 14;
    rahulProfile.workforceCapacity = 65;
    rahulProfile.maxProjectCapacity = 8;
    await rahulProfile.save();
  }

  await AdminAuditLogModel.create({
    performedBy: 'admin-system-audit',
    action: 'CONTRACTOR_NUMERIC_PROPERTIES_CORRECTION',
    entity: 'ContractorProfile',
    entityId: String(rahulProfile?._id || cid),
    previousValue: prevValues,
    updatedValue: { yearsOfExperience: 14, workforceCapacity: 65, maxProjectCapacity: 8 },
    timestamp: new Date(),
    method: 'PATCH',
    path: '/admin/contractors/rahul-numeric-restore',
    responseStatus: 200,
  });

  const updatedRahulProfile = await ContractorProfileModel.findOne({ contractorUserId: cid }).lean();
  console.log('Rahul Test restored numeric values in MongoDB:');
  console.log({
    userId: rahulUser._id,
    name: rahulUser.name,
    email: rahulUser.email,
    yearsOfExperience: updatedRahulProfile?.yearsOfExperience,
    workforceCapacity: updatedRahulProfile?.workforceCapacity,
    maxProjectCapacity: updatedRahulProfile?.maxProjectCapacity,
  });

  await mongoose.disconnect();
}

restoreRahulNumeric().catch(console.error);
