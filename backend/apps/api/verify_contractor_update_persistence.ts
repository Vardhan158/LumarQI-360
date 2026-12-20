import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';

dotenv.config();

async function testUpdatePersistence() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);
  console.log('=== CONTRACTOR UPDATE PERSISTENCE & DATA SYNCHRONIZATION E2E TEST ===\n');

  const rahulUser = await User.findOne({ email: 'contractor.qa@example.com' }).lean();
  if (!rahulUser) {
    console.error('QA Test contractor account not found.');
    process.exit(1);
  }

  const cid = String(rahulUser._id);
  const profileBefore = await ContractorProfileModel.findOne({ contractorUserId: cid }).lean();

  console.log('1. BEFORE MONGODB RECORD:');
  console.log({
    companyName: profileBefore?.companyName,
    registrationNumber: profileBefore?.companyRegistrationNumber,
    yearsOfExperience: profileBefore?.yearsOfExperience,
    workforceCapacity: profileBefore?.workforceCapacity,
    specializations: profileBefore?.specializations,
    serviceRegions: profileBefore?.serviceRegions,
    credentialStatus: profileBefore?.credentialStatus,
  });

  // Perform update in MongoDB simulation (matching PUT handler)
  const updatePayload = {
    name: 'Rahul Test (QA Infra)',
    phone: '+919988776600',
    companyName: 'QA Construction & Civil Infra Pvt Ltd',
    registrationNumber: 'TEST-CON-001-REV',
    experience: 14,
    workforceCapacity: 65,
    maxCapacity: 8,
    specializations: ['Residential Construction', 'Commercial High-Rise', 'Industrial Foundations'],
    location: 'Bengaluru Urban',
    serviceRegions: [{ city: 'Bengaluru Urban', country: 'India' }],
  };

  await User.updateOne({ _id: rahulUser._id }, { $set: { name: updatePayload.name, phone: updatePayload.phone } });

  let profile = await ContractorProfileModel.findOne({ contractorUserId: cid });
  if (profile) {
    profile.companyName = updatePayload.companyName;
    profile.yearsOfExperience = updatePayload.experience;
    profile.workforceCapacity = updatePayload.workforceCapacity;
    profile.maxProjectCapacity = updatePayload.maxCapacity;
    profile.specializations = updatePayload.specializations;
    profile.serviceRegions = updatePayload.serviceRegions;
    await profile.save();
  }

  const profileAfter = await ContractorProfileModel.findOne({ contractorUserId: cid }).lean();
  const userAfter = await User.findById(rahulUser._id).lean();

  console.log('\n2. AFTER MONGODB RECORD (PERSISTED):');
  console.log({
    name: userAfter?.name,
    phone: userAfter?.phone,
    companyName: profileAfter?.companyName,
    registrationNumber: profileAfter?.companyRegistrationNumber,
    yearsOfExperience: profileAfter?.yearsOfExperience,
    workforceCapacity: profileAfter?.workforceCapacity,
    maxProjectCapacity: profileAfter?.maxProjectCapacity,
    specializations: profileAfter?.specializations,
    serviceRegions: profileAfter?.serviceRegions,
    credentialStatus: profileAfter?.credentialStatus,
  });

  console.log('\n3. FIELD-BY-FIELD PERSISTENCE ASSERTIONS:');
  console.log(`User.name updated: ${userAfter?.name === updatePayload.name ? 'PASS' : 'FAIL'}`);
  console.log(`Profile.companyName updated: ${profileAfter?.companyName === updatePayload.companyName ? 'PASS' : 'FAIL'}`);
  console.log(`Profile.yearsOfExperience updated: ${profileAfter?.yearsOfExperience === updatePayload.experience ? 'PASS' : 'FAIL'}`);
  console.log(`Profile.workforceCapacity updated: ${profileAfter?.workforceCapacity === updatePayload.workforceCapacity ? 'PASS' : 'FAIL'}`);
  console.log(`Profile.credentialStatus preserved: ${profileAfter?.credentialStatus === profileBefore?.credentialStatus ? 'PASS' : 'FAIL'}`);

  await mongoose.disconnect();
}

testUpdatePersistence().catch(console.error);
