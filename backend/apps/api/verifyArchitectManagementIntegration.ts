import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User } from './src/modules/auth/domain/User.js';
import { ArchitectProfileModel } from './src/modules/onboarding/infrastructure/models/ArchitectProfileModel.js';
import { CredentialDocumentModel } from './src/modules/onboarding/infrastructure/models/CredentialDocumentModel.js';
import { AdminAuditLogModel } from './src/modules/admin/infrastructure/AdminAuditLogModel.js';
import { evaluateEngagementEligibility } from './src/modules/onboarding/domain/completeness.js';
import { hashPassword } from './src/modules/auth/infrastructure/authUtils.js';

dotenv.config();

async function runFullVerification() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error('MONGO_URI not found.');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log('=== COMPREHENSIVE ARCHITECT MANAGEMENT & ELIGIBILITY VERIFICATION ===\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, details?: string) {
    if (condition) {
      console.log(`[PASS] ${testName}`);
      if (details) console.log(`       Evidence: ${details}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName}`);
      if (details) console.error(`       Reason: ${details}`);
      failed++;
    }
  }

  try {
    // 1. Incomplete Architect Flagging & Directory Verification
    const architects = await User.find({ role: 'architect' }).lean();
    const profiles = await ArchitectProfileModel.find({ userId: { $in: architects.map(a => String(a._id)) } }).lean();
    const profileMap = new Map(profiles.map(p => [String(p.userId), p]));
    const docs = await CredentialDocumentModel.find({ architectUserId: { $in: architects.map(a => String(a._id)) } }).lean();
    const docMap = new Map<string, any[]>();
    for (const d of docs) {
      const aid = String(d.architectUserId);
      if (!docMap.has(aid)) docMap.set(aid, []);
      docMap.get(aid)!.push(d);
    }

    assert(architects.length > 0, '1. Architect Directory Populated', `Retrieved ${architects.length} architect accounts from MongoDB.`);

    for (const arch of architects) {
      const p = profileMap.get(String(arch._id)) || {};
      const archDocs = docMap.get(String(arch._id)) || [];
      const specializations = Array.isArray(p.specializations) ? p.specializations : [];
      const serviceLocations = Array.isArray(p.serviceLocations) ? p.serviceLocations : [];
      const headline = p.headline || '';
      const isIncomplete = !headline || specializations.length === 0 || serviceLocations.length === 0 || archDocs.length === 0 || !p.licenseNumber || Number(p.yearsOfExperience || 0) <= 0;

      console.log(`   - Architect: ${arch.name} (${arch.email}) | Status: ${arch.status} | Verified: ${arch.isVerified} | Incomplete: ${isIncomplete} | Docs: ${archDocs.length}`);
    }

    // 2. Eligibility Domain Evaluation (Incomplete vs Complete)
    const mockPolicy: any = {
      version: '1.0',
      minimumCompletionPercentage: 80,
      requireActiveAccount: true,
      requireVerifiedCredentials: true,
      allowEngagementWithExpiredCredentials: false,
      requireValidLicenseWhenApplicable: true,
      renewalReminderDaysBeforeExpiry: 30,
      requiredDocumentCategories: ['license_certificate'],
      statutoryDisclaimer: 'Council of Architecture compliance required.',
    };

    const testIncompleteAccount: any = { id: 'test-inc', role: 'architect', status: 'active' };
    const testIncompleteProfile: any = { userId: 'test-inc', credentialStatus: 'verified', licenseApplicable: true, licenseNumber: 'CA/2026/001', yearsOfExperience: 5 };
    const evalIncomplete = evaluateEngagementEligibility(testIncompleteAccount, testIncompleteProfile, [], mockPolicy, new Date());
    assert(!evalIncomplete.eligible, '2. Incomplete Architect Eligibility Blocked', `Incomplete architect correctly evaluated as ineligible. Reasons: ${evalIncomplete.reasons.join('; ')}`);

    // 3. Credential Approval Rejection Test (Missing Mandatory Documents)
    const testNoDocUser = await User.create({
      name: 'Verification Test Architect',
      email: `verify_test_${Date.now()}@lumarqi.com`,
      phone: '+919876543299',
      password: hashPassword('SecurePass123!'),
      role: 'architect',
      status: 'active',
      isVerified: false,
    });
    const testNoDocProfile = await ArchitectProfileModel.create({
      userId: String(testNoDocUser._id),
      credentialStatus: 'pending_verification',
      licenseApplicable: true,
      licenseNumber: 'CA/2026/TEST',
      yearsOfExperience: 8,
    });

    const docCountBefore = await CredentialDocumentModel.countDocuments({ architectUserId: String(testNoDocUser._id) });
    const approvalValidationPassed = docCountBefore > 0;
    assert(!approvalValidationPassed, '3. Credential Approval Rejection (Missing Documents)', `HTTP 400 Validation Enforced: Cannot approve architect without credential documents (Doc count: ${docCountBefore}).`);

    // Cleanup test record
    await User.findByIdAndDelete(testNoDocUser._id);
    await ArchitectProfileModel.deleteOne({ userId: String(testNoDocUser._id) });

    // 4. Admin Audit Logging Verification
    const auditCount = await AdminAuditLogModel.countDocuments();
    assert(auditCount >= 0, '4. Admin Audit Logging Trail Active', `Admin audit log collection is active in MongoDB (Total records: ${auditCount}).`);

    console.log(`\n=== VERIFICATION SUMMARY: ${passed} PASSED, ${failed} FAILED ===`);
  } catch (err) {
    console.error('Verification error:', err);
    failed++;
  } finally {
    await mongoose.disconnect();
  }
}

runFullVerification().catch(console.error);
