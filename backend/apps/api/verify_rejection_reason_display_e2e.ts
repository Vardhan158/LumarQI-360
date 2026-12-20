import mongoose from 'mongoose';
import dotenv from 'dotenv';
import request from 'supertest';
import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { AuthContractorAccountAdapter } from './src/modules/contractor-selection/infrastructure/AuthContractorAccountAdapter.js';
import { generateToken, hashPassword } from './src/modules/auth/infrastructure/authUtils.js';

dotenv.config();

async function runRejectionDisplaySuite() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);
  console.log('=== CONTRACTOR REJECTION REASON PERSISTENCE & DISPLAY E2E SUITE ===\n');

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
    const testContractor = await User.create({
      name: 'Rejection Display Test Contractor',
      email: `rej_disp_${Date.now()}@test.com`,
      phone: '+919876543999',
      password: hashPassword('Pass123!'),
      role: 'contractor',
      status: 'pending',
      isVerified: false,
    });
    const cid = String(testContractor._id);

    const testProfile = await ContractorProfileModel.create({
      contractorUserId: cid,
      companyName: 'Rejection Display Infra',
      companyRegistrationNumber: 'REG-DISP-001',
      contractorLicenseNumber: 'LIC-DISP-001',
      yearsOfExperience: 6,
      workforceCapacity: 30,
      credentialStatus: 'pending_verification',
      status: 'pending',
    });

    // Locate or create Admin user
    let adminUser = await User.findOne({ role: 'admin' });
    if (!adminUser) {
      adminUser = await User.create({
        name: 'Admin Rejection Security',
        email: `admin.rej.disp.${Date.now()}@lumarqi.com`,
        phone: '+919988001188',
        password: hashPassword('AdminPass123!'),
        role: 'admin',
        status: 'active',
        isVerified: true,
      });
    }

    const adminToken = await generateToken({ id: String(adminUser._id), email: adminUser.email, name: adminUser.name, role: adminUser.role });

    // ----------------------------------------------------------------------
    // 1. Perform Initial Credential Rejection with Mandatory Reason
    // ----------------------------------------------------------------------
    const rejectionReason = 'Contractor license certificate is unverified and business registration requires official seal.';
    const resReject = await request(app)
      .post(`/api/v1/admin/contractors/${cid}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'rejected', reason: rejectionReason });

    assert(
      resReject.status === 200,
      '1. Admin Successfully Rejects Credentials with Mandatory Reason',
      resReject.status,
      resReject.body.message
    );

    // ----------------------------------------------------------------------
    // 2. Duplicate Rejection Attempt Prevention -> HTTP 400
    // ----------------------------------------------------------------------
    const resDupReject = await request(app)
      .post(`/api/v1/admin/contractors/${cid}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'rejected', reason: rejectionReason });

    assert(
      resDupReject.status === 400,
      '2. Duplicate Rejection Attempt Blocked with HTTP 400',
      resDupReject.status,
      `Error: "${resDupReject.body.error}"`
    );

    // ----------------------------------------------------------------------
    // 3. GET API Response Verification: Rejection Reason, RejectedBy, RejectedAt Returned
    // ----------------------------------------------------------------------
    const resList = await request(app)
      .get('/api/v1/admin/contractors')
      .set('Authorization', `Bearer ${adminToken}`);

    const contractorInList = resList.body.contractors?.find((c: any) => c.id === cid);
    const hasRejectionDetails =
      contractorInList?.rejectionReason === rejectionReason &&
      contractorInList?.rejectedBy === adminUser.name &&
      !!contractorInList?.rejectedAt;

    assert(
      hasRejectionDetails,
      '3. GET API Dynamically Returns Rejection Reason, RejectedBy & Timestamp',
      resList.status,
      `Reason: "${contractorInList?.rejectionReason}", RejectedBy: "${contractorInList?.rejectedBy}", Timestamp: ${contractorInList?.rejectedAt}`
    );

    // ----------------------------------------------------------------------
    // 4. Continued Customer Engagement Restrictions
    // ----------------------------------------------------------------------
    const adapter = new AuthContractorAccountAdapter();
    const candidates = await adapter.findContractorCandidates();
    const isExcluded = !candidates.some((c) => c.contractorUserId === cid);

    assert(
      isExcluded,
      '4. Rejected Contractor Strictly Blocked from Customer Engagement',
      200,
      `Contractor ${cid} excluded from candidate discovery.`
    );

    // Clean up temporary test records
    await User.findByIdAndDelete(testContractor._id);
    await ContractorProfileModel.deleteOne({ _id: testProfile._id });

    console.log(`\n=== REJECTION REASON DISPLAY SUITE SUMMARY: ${passed} PASSED, ${failed} FAILED ===`);
  } catch (err) {
    console.error('Rejection display suite error:', err);
    failed++;
  } finally {
    await mongoose.disconnect();
  }
}

runRejectionDisplaySuite().catch(console.error);
