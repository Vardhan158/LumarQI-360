import mongoose from 'mongoose';
import dotenv from 'dotenv';
import request from 'supertest';
import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { ContractorCredentialDocumentModel } from './src/modules/contractor-selection/infrastructure/models/ContractorCredentialDocumentModel.js';
import { AuthContractorAccountAdapter } from './src/modules/contractor-selection/infrastructure/AuthContractorAccountAdapter.js';
import { generateToken, hashPassword } from './src/modules/auth/infrastructure/authUtils.js';

dotenv.config();

async function runApprovalRejectionSuite() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);
  console.log('=== CONTRACTOR CREDENTIAL APPROVAL REJECTION & SECURITY E2E TEST ===\n');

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
    // Locate Rahul Test contractor
    const rahulUser = await User.findOne({ email: 'contractor.qa@example.com' }).lean();
    if (!rahulUser) {
      console.error('Rahul Test contractor user not found in MongoDB.');
      process.exit(1);
    }
    const rahulId = String(rahulUser._id);
    const docCount = await ContractorCredentialDocumentModel.countDocuments({ contractorUserId: rahulId });

    // Locate or create Admin User in MongoDB
    let adminUser = await User.findOne({ role: 'admin' });
    if (!adminUser) {
      adminUser = await User.create({
        name: 'Admin E2E Security',
        email: `admin.security.${Date.now()}@lumarqi.com`,
        phone: '+919988001122',
        password: hashPassword('AdminPass123!'),
        role: 'admin',
        status: 'active',
        isVerified: true,
      });
    }

    // Locate or create Client User in MongoDB
    let clientUser = await User.findOne({ role: 'client' });
    if (!clientUser) {
      clientUser = await User.create({
        name: 'Client E2E Security',
        email: `client.security.${Date.now()}@lumarqi.com`,
        phone: '+919988001133',
        password: hashPassword('ClientPass123!'),
        role: 'client',
        status: 'active',
        isVerified: true,
      });
    }

    // Generate Auth Tokens for Real Database Users
    const adminToken = await generateToken({ id: String(adminUser._id), email: adminUser.email, name: adminUser.name, role: adminUser.role });
    const clientToken = await generateToken({ id: String(clientUser._id), email: clientUser.email, name: clientUser.name, role: clientUser.role });

    // ----------------------------------------------------------------------
    // 1. Non-Admin Attempts Approval -> HTTP 403 Forbidden
    // ----------------------------------------------------------------------
    const resForbidden = await request(app)
      .post(`/api/v1/admin/contractors/${rahulId}/verify`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ status: 'verified' });

    assert(
      resForbidden.status === 403,
      '1. Non-Admin Approval Attempt Rejected',
      resForbidden.status,
      resForbidden.body.error || 'Access denied'
    );

    // ----------------------------------------------------------------------
    // 2. Admin Approval Attempt for Incomplete Profile (0 Docs) -> HTTP 400
    // ----------------------------------------------------------------------
    const resApprovalRejected = await request(app)
      .post(`/api/v1/admin/contractors/${rahulId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'verified' });

    assert(
      resApprovalRejected.status === 400,
      '2. Admin Approval Rejected for Incomplete Profile with 0 Documents',
      resApprovalRejected.status,
      `Doc Count: ${docCount} | Error: "${resApprovalRejected.body.error}"`
    );

    // ----------------------------------------------------------------------
    // 3. MongoDB Assertions: Statuses Remain Unchanged
    // ----------------------------------------------------------------------
    const userAfter = await User.findById(rahulId).lean();
    const profileAfter = await ContractorProfileModel.findOne({ contractorUserId: rahulId }).lean();

    const isUnchanged =
      userAfter?.isVerified === false &&
      userAfter?.status === 'pending' &&
      profileAfter?.credentialStatus === 'pending_verification' &&
      profileAfter?.status === 'pending';

    assert(
      isUnchanged,
      '3. MongoDB Assertions: Verification & Account Statuses Unchanged',
      200,
      `isVerified: ${userAfter?.isVerified}, User Status: "${userAfter?.status}", Credential Status: "${profileAfter?.credentialStatus}"`
    );

    // ----------------------------------------------------------------------
    // 4. Customer Engagement Eligibility Assertion
    // ----------------------------------------------------------------------
    const adapter = new AuthContractorAccountAdapter();
    const candidates = await adapter.findContractorCandidates();
    const isRahulExcluded = !candidates.some((c) => c.contractorUserId === rahulId);

    assert(
      isRahulExcluded,
      '4. Customer Engagement Blocked at Backend Gate',
      200,
      `Rahul Test (ID: ${rahulId}) excluded from eligible candidates list. Total eligible: ${candidates.length}`
    );

    console.log(`\n=== APPROVAL REJECTION SUITE SUMMARY: ${passed} PASSED, ${failed} FAILED ===`);
  } catch (err) {
    console.error('Error during approval rejection test:', err);
    failed++;
  } finally {
    await mongoose.disconnect();
  }
}

runApprovalRejectionSuite().catch(console.error);
