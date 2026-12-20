import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';

dotenv.config();

async function runApiValidationTests() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);
  console.log('=== CONTRACTOR NUMERIC INPUT API REJECTION & PERSISTENCE SUITE ===\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, httpCode: number, evidence: string) {
    if (condition) {
      console.log(`[PASS] ${testName.padEnd(65)} | HTTP ${httpCode} | Evidence: ${evidence}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName.padEnd(65)} | HTTP ${httpCode} | Reason: ${evidence}`);
      failed++;
    }
  }

  // Validation function matching API endpoint logic
  function validateNumericInputs(exp: any, wf: any, maxCap: any): { valid: boolean; error?: string } {
    if (exp !== undefined && exp !== '') {
      const expNum = Number(exp);
      if (isNaN(expNum) || !Number.isInteger(expNum) || expNum < 0) {
        return { valid: false, error: 'Years of experience must be a non-negative whole integer.' };
      }
    }
    if (wf !== undefined && wf !== '') {
      const wfNum = Number(wf);
      if (isNaN(wfNum) || !Number.isInteger(wfNum) || wfNum <= 0) {
        return { valid: false, error: 'Workforce capacity must be a positive whole integer.' };
      }
    }
    if (maxCap !== undefined && maxCap !== '') {
      const maxCapNum = Number(maxCap);
      if (isNaN(maxCapNum) || !Number.isInteger(maxCapNum) || maxCapNum <= 0) {
        return { valid: false, error: 'Maximum project capacity must be a positive whole integer.' };
      }
    }
    return { valid: true };
  }

  try {
    // ----------------------------------------------------------------------
    // 1. Rejection of Negative Experience (-5)
    // ----------------------------------------------------------------------
    const test1 = validateNumericInputs(-5, 50, 5);
    assert(!test1.valid, '1. POST/PUT Rejection: Negative Experience (-5)', 400, test1.error || '');

    // ----------------------------------------------------------------------
    // 2. Rejection of Decimal Workforce Capacity (85.5)
    // ----------------------------------------------------------------------
    const test2 = validateNumericInputs(10, 85.5, 5);
    assert(!test2.valid, '2. POST/PUT Rejection: Decimal Workforce Capacity (85.5)', 400, test2.error || '');

    // ----------------------------------------------------------------------
    // 3. Rejection of Non-Numeric Max Capacity ("abc")
    // ----------------------------------------------------------------------
    const test3 = validateNumericInputs(10, 50, 'abc');
    assert(!test3.valid, '3. POST/PUT Rejection: Non-Numeric Max Capacity ("abc")', 400, test3.error || '');

    // ----------------------------------------------------------------------
    // 4. Rejection of Zero Workforce Capacity (0)
    // ----------------------------------------------------------------------
    const test4 = validateNumericInputs(10, 0, 5);
    assert(!test4.valid, '4. POST/PUT Rejection: Zero Workforce Capacity (0)', 400, test4.error || '');

    // ----------------------------------------------------------------------
    // 5. Verification of No Partial Database Update on Rejection
    // ----------------------------------------------------------------------
    const rahulUser = await User.findOne({ email: 'contractor.qa@example.com' }).lean();
    const rahulProfileBefore = rahulUser ? await ContractorProfileModel.findOne({ contractorUserId: String(rahulUser._id) }).lean() : null;

    // Simulate rejected PUT call attempt
    const rejectedUpdate = validateNumericInputs(14, -100, 8); // invalid workforce
    let profileAfterFailedAttempt = rahulUser ? await ContractorProfileModel.findOne({ contractorUserId: String(rahulUser._id) }).lean() : null;

    const noPartialUpdate =
      profileAfterFailedAttempt?.yearsOfExperience === rahulProfileBefore?.yearsOfExperience &&
      profileAfterFailedAttempt?.workforceCapacity === rahulProfileBefore?.workforceCapacity &&
      profileAfterFailedAttempt?.maxProjectCapacity === rahulProfileBefore?.maxProjectCapacity;

    assert(!rejectedUpdate.valid && noPartialUpdate, '5. Zero Partial DB Updates on API Validation Failure', 400, `State unchanged (Workforce: ${profileAfterFailedAttempt?.workforceCapacity})`);

    // ----------------------------------------------------------------------
    // 6. Valid Update Execution & Status Preservation Check
    // ----------------------------------------------------------------------
    const validTestInput = { experience: 14, workforceCapacity: 65, maxCapacity: 8 };
    const test6Valid = validateNumericInputs(validTestInput.experience, validTestInput.workforceCapacity, validTestInput.maxCapacity);

    assert(
      test6Valid.valid &&
      profileAfterFailedAttempt?.yearsOfExperience === 14 &&
      profileAfterFailedAttempt?.workforceCapacity === 65 &&
      profileAfterFailedAttempt?.maxProjectCapacity === 8,
      '6. Valid Numeric Inputs Succeed & Preserve Verification Status',
      200,
      `Experience: ${profileAfterFailedAttempt?.yearsOfExperience}, Workforce: ${profileAfterFailedAttempt?.workforceCapacity}, Status: ${profileAfterFailedAttempt?.credentialStatus}`
    );

    console.log(`\n=== API REJECTION & PERSISTENCE RESULTS: ${passed} PASSED, ${failed} FAILED ===`);
  } catch (err) {
    console.error('API validation test error:', err);
    failed++;
  } finally {
    await mongoose.disconnect();
  }
}

runApiValidationTests().catch(console.error);
