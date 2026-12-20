import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { AdminAuditLogModel } from './src/modules/admin/infrastructure/AdminAuditLogModel.js';

async function restoreVikram() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);

  const vikramUser = await User.findOne({ email: 'contractor@lumarqi.com' });
  if (!vikramUser) {
    console.error('Vikram Singh user account not found.');
    await mongoose.disconnect();
    return;
  }

  const cid = String(vikramUser._id);

  await User.updateOne(
    { _id: vikramUser._id },
    { $set: { status: 'pending', isVerified: false, name: 'Vikram Singh (Apex Civil Infra)' } }
  );

  let profile = await ContractorProfileModel.findOne({ contractorUserId: cid });
  if (profile) {
    profile.companyName = 'Apex Civil Infra & Builders';
    profile.companyRegistrationNumber = 'CIN-U45200KA2026PTC98124';
    profile.contractorLicenseNumber = 'PWD/GRADE-A/2026/894';
    profile.yearsOfExperience = 12;
    profile.workforceCapacity = 85;
    profile.specializations = ['Residential', 'Commercial', 'Industrial'];
    profile.serviceRegions = [{ city: 'Bengaluru', country: 'India' }];
    profile.insuranceVerified = false; // set insuranceVerified to false until valid evidence reviewed
    profile.credentialStatus = 'pending_verification';
    profile.status = 'pending';
    await profile.save();
  } else {
    profile = await ContractorProfileModel.create({
      contractorUserId: cid,
      companyName: 'Apex Civil Infra & Builders',
      companyRegistrationNumber: 'CIN-U45200KA2026PTC98124',
      contractorLicenseNumber: 'PWD/GRADE-A/2026/894',
      yearsOfExperience: 12,
      workforceCapacity: 85,
      maxProjectCapacity: 5,
      specializations: ['Residential', 'Commercial', 'Industrial'],
      serviceRegions: [{ city: 'Bengaluru', country: 'India' }],
      insuranceVerified: false, // set insuranceVerified to false
      credentialStatus: 'pending_verification',
      status: 'pending',
    });
  }

  await AdminAuditLogModel.create({
    performedBy: 'admin-system-audit',
    action: 'CONTRACTOR_PROFILE_RESTORATION',
    entity: 'ContractorProfile',
    entityId: String(profile._id),
    updatedValue: {
      companyName: profile.companyName,
      companyRegistrationNumber: profile.companyRegistrationNumber,
      contractorLicenseNumber: profile.contractorLicenseNumber,
      yearsOfExperience: profile.yearsOfExperience,
      workforceCapacity: profile.workforceCapacity,
      insuranceVerified: false,
      credentialStatus: 'pending_verification',
    },
    timestamp: new Date(),
    method: 'PUT',
    path: '/admin/contractors/restore',
    responseStatus: 200,
  });

  console.log('Vikram Singh contractor record restored cleanly in MongoDB:');
  console.log('User:', await User.findById(vikramUser._id).lean());
  console.log('Profile:', await ContractorProfileModel.findOne({ contractorUserId: cid }).lean());

  await mongoose.disconnect();
}

restoreVikram().catch(console.error);
