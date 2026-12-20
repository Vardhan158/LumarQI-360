import mongoose from 'mongoose';
import dotenv from 'dotenv';
import request from 'supertest';
import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { AdminAuditLogModel } from './src/modules/admin/infrastructure/AdminAuditLogModel.js';
import { generateToken, hashPassword } from './src/modules/auth/infrastructure/authUtils.js';

dotenv.config();

async function runRejectionModalVerification() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);
  console.log('=== CONTRACTOR CUSTOM REJECTION MODAL & MANDATORY REASON E2E SUITE ===\n');

  const app = (await import('./src/app.js')).app;

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, httpCode: number, evidence: string) {
    if (condition) {
      console.log(`[PASS] ${testName.padEnd(70)} | HTTP ${httpCode} | Evidence: ${evidence}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName.padEnd(70)} | HTTP ${httpCode} | Reason: ${evidence}`);
      failed++;
    }
  }

  try {
    // Setup temporary test contractor
    const testContractorUser = await User.create({
      name: 'Rejection Modal Test Contractor',
      email: `rej_modal_${Date.now()}@test.com`,
      phone: '+919876543888',
      password: hashPassword('Pass123!'),
      role: 'contractor',
      status: 'pending',
      isVerified: false,
    });
    const cid = String(testContractorUser._id);

    const testContractorProfile = await ContractorProfileModel.create({
      contractorUserId: cid,
      companyName: 'Rejection Modal Test Infra',
      companyRegistrationNumber: 'REG-REJ-001',
      contractorLicenseNumber: 'LIC-REJ-001',
      yearsOfExperience: 5,
      workforceCapacity: 20,
      credentialStatus: 'pending_verification',
      status: 'pending',
    });

    // Locate or create Admin user
    let adminUser = await User.findOne({ role: 'admin' });
    if (!adminUser) {
      adminUser = await User.create({
        name: 'Admin E2E Security',
        email: `admin.rejection.${Date.now()}@lumarqi.com`,
        phone: '+919988001199',
        password: hashPassword('AdminPass123!'),
        role: 'admin',
        status: 'active',
        isVerified: true,
      });
    }

    const adminToken = await generateToken({ id: String(adminUser._id), email: adminUser.email, name: adminUser.name, role: adminUser.role });

    // ----------------------------------------------------------------------
    // 1. Rejection Rejection without reason / < 5 chars -> HTTP 400
    // ----------------------------------------------------------------------
    const resShortReason = await request(app)
      .post(`/api/v1/admin/contractors/${cid}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'rejected', reason: 'bad' });

    assert(
      resShortReason.status === 400,
      '1. Backend API Rejects Rejection Without Mandatory Reason (<5 chars)',
      resShortReason.status,
      `Response Error: "${resShortReason.body.error}"`
    );

    // ----------------------------------------------------------------------
    // 2. Rejection Success with Valid Reason (>= 5 chars) -> HTTP 200
    // ----------------------------------------------------------------------
    const validReason = 'Contractor license document is invalid and business registration is unverified.';
    const resSuccessRejection = await request(app)
      .post(`/api/v1/admin/contractors/${cid}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'rejected', reason: validReason });

    assert(
      resSuccessRejection.status === 200,
      '2. Backend API Accepts Rejection With Valid Reason & Updates Status',
      resSuccessRejection.status,
      `Message: "${resSuccessRejection.body.message}"`
    );

    // ----------------------------------------------------------------------
    // 3. MongoDB Persistence Assertion: profile.rejectionReason === validReason
    // ----------------------------------------------------------------------
    const savedProfile = await ContractorProfileModel.findOne({ contractorUserId: cid }).lean();
    const isReasonSaved = savedProfile?.rejectionReason === validReason && savedProfile?.credentialStatus === 'rejected';

    assert(
      isReasonSaved,
      '3. Rejection Reason & Credential Status Persisted in MongoDB',
      200,
      `Credential Status: "${savedProfile?.credentialStatus}" | Rejection Reason: "${savedProfile?.rejectionReason}"`
    );

    // Clean up temporary test records
    await User.findByIdAndDelete(testContractorUser._id);
    await ContractorProfileModel.deleteOne({ _id: testContractorProfile._id });

    console.log(`\n=== CUSTOM REJECTION MODAL E2E SUMMARY: ${passed} PASSED, ${failed} FAILED ===`);
  } catch (err) {
    console.error('Rejection modal E2E error:', err);
    failed++;
  } finally {
    await mongoose.disconnect();
  }
}

runRejectionModalVerification().catch(console.error);
