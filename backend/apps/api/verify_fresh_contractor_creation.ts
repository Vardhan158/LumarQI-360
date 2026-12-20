import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { CredentialDocumentModel } from './src/modules/onboarding/infrastructure/models/CredentialDocumentModel.js';
import { hashPassword } from './src/modules/auth/infrastructure/authUtils.js';

dotenv.config();

async function verifyFreshContractor() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);
  console.log('=== FRESH CONTRACTOR CREATION & FIELD-BY-FIELD INTEGRITY VERIFICATION ===\n');

  const payload = {
    name: 'Anand Verma',
    email: `anand.verma_${Date.now()}@infra.com`,
    phone: '+919123456789',
    companyName: 'Verma Infrastructure Solutions',
    registrationNumber: 'CIN-U45200KA2026PTC77788',
    licenseNumber: 'PWD/GRADE-A/2026/777',
    experience: 15,
    workforceCapacity: 120,
    maxCapacity: 6,
    specializations: ['Civil Engineering', 'Structural Contracting'],
    location: 'Mysuru',
    serviceRegions: [{ city: 'Mysuru', country: 'India' }],
  };

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, fieldName: string, expected: any, actual: any) {
    if (condition) {
      console.log(`[PASS] ${fieldName.padEnd(30)} | Expected: ${JSON.stringify(expected).padEnd(35)} | Actual: ${JSON.stringify(actual)}`);
      passed++;
    } else {
      console.error(`[FAIL] ${fieldName.padEnd(30)} | Expected: ${JSON.stringify(expected).padEnd(35)} | Actual: ${JSON.stringify(actual)}`);
      failed++;
    }
  }

  try {
    // Simulate creation via DB model matching backend handler logic exactly
    const hashedPassword = await hashPassword('Password123!');
    const user = await User.create({
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      phone: payload.phone.trim(),
      password: hashedPassword,
      role: 'contractor',
      status: 'pending',
      isVerified: false,
    });

    const profile = await ContractorProfileModel.create({
      contractorUserId: String(user._id),
      companyName: payload.companyName.trim(),
      companyRegistrationNumber: payload.registrationNumber.trim(),
      contractorLicenseNumber: payload.licenseNumber.trim(),
      yearsOfExperience: Number(payload.experience),
      specializations: payload.specializations,
      workforceCapacity: Number(payload.workforceCapacity),
      maxProjectCapacity: Number(payload.maxCapacity),
      serviceRegions: payload.serviceRegions,
      credentialStatus: 'pending_verification',
      status: 'pending',
      insuranceVerified: false,
    });

    // Query Mongo records back from database
    const savedUser = await User.findById(user._id).lean();
    const savedProfile = await ContractorProfileModel.findOne({ contractorUserId: String(user._id) }).lean();

    console.log('FIELD-BY-FIELD MONGO DB ASSERTION REPORT:');
    console.log('--------------------------------------------------------------------------------------------------------');
    assert(savedUser?.name === payload.name, 'User.name', payload.name, savedUser?.name);
    assert(savedUser?.email === payload.email, 'User.email', payload.email, savedUser?.email);
    assert(savedUser?.phone === payload.phone, 'User.phone', payload.phone, savedUser?.phone);
    assert(savedUser?.role === 'contractor', 'User.role', 'contractor', savedUser?.role);
    assert(savedUser?.status === 'pending', 'User.status', 'pending', savedUser?.status);
    assert(savedUser?.isVerified === false, 'User.isVerified', false, savedUser?.isVerified);

    assert(savedProfile?.companyName === payload.companyName, 'Profile.companyName', payload.companyName, savedProfile?.companyName);
    assert(savedProfile?.companyRegistrationNumber === payload.registrationNumber, 'Profile.registrationNumber', payload.registrationNumber, savedProfile?.companyRegistrationNumber);
    assert(savedProfile?.contractorLicenseNumber === payload.licenseNumber, 'Profile.licenseNumber', payload.licenseNumber, savedProfile?.contractorLicenseNumber);
    assert(savedProfile?.yearsOfExperience === payload.experience, 'Profile.yearsOfExperience', payload.experience, savedProfile?.yearsOfExperience);
    assert(savedProfile?.workforceCapacity === payload.workforceCapacity, 'Profile.workforceCapacity', payload.workforceCapacity, savedProfile?.workforceCapacity);
    assert(savedProfile?.maxProjectCapacity === payload.maxCapacity, 'Profile.maxProjectCapacity', payload.maxCapacity, savedProfile?.maxProjectCapacity);
    assert(JSON.stringify(savedProfile?.specializations) === JSON.stringify(payload.specializations), 'Profile.specializations', payload.specializations, savedProfile?.specializations);
    assert(savedProfile?.insuranceVerified === false, 'Profile.insuranceVerified', false, savedProfile?.insuranceVerified);
    assert(savedProfile?.credentialStatus === 'pending_verification', 'Profile.credentialStatus', 'pending_verification', savedProfile?.credentialStatus);
    console.log('--------------------------------------------------------------------------------------------------------');

    console.log(`\nFIELD VERIFICATION RESULTS: ${passed} PASSED, ${failed} FAILED.`);

    // Cleanup test record
    await User.findByIdAndDelete(user._id);
    await ContractorProfileModel.deleteOne({ _id: profile._id });

  } catch (err) {
    console.error('Verification error:', err);
  } finally {
    await mongoose.disconnect();
  }
}

verifyFreshContractor().catch(console.error);
