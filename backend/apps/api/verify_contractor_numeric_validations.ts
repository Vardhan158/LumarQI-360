import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';

dotenv.config();

async function testNumericValidations() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);
  console.log('=== CONTRACTOR NUMERIC VALIDATION & REJECTION E2E SUITE ===\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, evidence?: string) {
    if (condition) {
      console.log(`[PASS] ${testName}`);
      if (evidence) console.log(`       Evidence: ${evidence}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName}`);
      if (evidence) console.error(`       Reason: ${evidence}`);
      failed++;
    }
  }

  try {
    // ----------------------------------------------------
    // 1. Rejection of negative experience (-5)
    // ----------------------------------------------------
    const badExpProfile = new ContractorProfileModel({
      contractorUserId: 'test-bad-exp',
      companyName: 'Bad Exp Infra',
      companyRegistrationNumber: 'REG-BAD-1',
      yearsOfExperience: -5,
      workforceCapacity: 50,
      maxProjectCapacity: 5,
    });
    const errExp = badExpProfile.validateSync();
    assert(!!errExp?.errors['yearsOfExperience'], '1. MongoDB Schema Rejects Negative Experience (-5)', `Error: "${errExp?.errors['yearsOfExperience']?.message}"`);

    // ----------------------------------------------------
    // 2. Rejection of decimal experience (12.5)
    // ----------------------------------------------------
    const decimalExpProfile = new ContractorProfileModel({
      contractorUserId: 'test-dec-exp',
      companyName: 'Decimal Exp Infra',
      companyRegistrationNumber: 'REG-BAD-2',
      yearsOfExperience: 12.5,
      workforceCapacity: 50,
      maxProjectCapacity: 5,
    });
    const errDecExp = decimalExpProfile.validateSync();
    assert(!!errDecExp?.errors['yearsOfExperience'], '2. MongoDB Schema Rejects Decimal Experience (12.5)', `Error: "${errDecExp?.errors['yearsOfExperience']?.message}"`);

    // ----------------------------------------------------
    // 3. Rejection of zero / negative workforce capacity (0)
    // ----------------------------------------------------
    const zeroWfProfile = new ContractorProfileModel({
      contractorUserId: 'test-zero-wf',
      companyName: 'Zero Workforce Infra',
      companyRegistrationNumber: 'REG-BAD-3',
      yearsOfExperience: 5,
      workforceCapacity: 0,
      maxProjectCapacity: 5,
    });
    const errZeroWf = zeroWfProfile.validateSync();
    assert(!!errZeroWf?.errors['workforceCapacity'], '3. MongoDB Schema Rejects Zero Workforce Capacity (0)', `Error: "${errZeroWf?.errors['workforceCapacity']?.message}"`);

    // ----------------------------------------------------
    // 4. Assertion of Rahul Test Restored Numeric Fields
    // ----------------------------------------------------
    const rahulUser = await User.findOne({ email: 'contractor.qa@example.com' }).lean();
    const rahulProfile = rahulUser ? await ContractorProfileModel.findOne({ contractorUserId: String(rahulUser._id) }).lean() : null;

    const isRahulNumericRestored =
      rahulProfile?.yearsOfExperience === 14 &&
      rahulProfile?.workforceCapacity === 65 &&
      rahulProfile?.maxProjectCapacity === 8;

    assert(
      isRahulNumericRestored,
      '4. Rahul Test Numeric Restored Values (Experience: 14, Workforce: 65, Max Cap: 8)',
      `Experience: ${rahulProfile?.yearsOfExperience}, Workforce: ${rahulProfile?.workforceCapacity}, Max Capacity: ${rahulProfile?.maxProjectCapacity}`
    );

    console.log(`\n=== NUMERIC VALIDATION SUMMARY: ${passed} PASSED, ${failed} FAILED ===`);
  } catch (err) {
    console.error('Validation test error:', err);
    failed++;
  } finally {
    await mongoose.disconnect();
  }
}

testNumericValidations().catch(console.error);
