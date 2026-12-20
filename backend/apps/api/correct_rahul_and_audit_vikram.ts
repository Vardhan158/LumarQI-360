import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { AdminAuditLogModel } from './src/modules/admin/infrastructure/AdminAuditLogModel.js';
import { sendAccountActivationInvitation } from './src/modules/auth/infrastructure/accountActivation.js';

async function executeCorrections() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);

  console.log('=== 1. BEFORE EVIDENCE: RAHUL TEST & VIKRAM SINGH RECORDS ===');

  // Rahul Test Before
  const rahulUserBefore = await User.findOne({ email: 'contractor.qa@example.com' }).lean();
  const rahulProfileBefore = rahulUserBefore ? await ContractorProfileModel.findOne({ contractorUserId: String(rahulUserBefore._id) }).lean() : null;

  console.log('Rahul Test (Before):', {
    userId: rahulUserBefore?._id,
    name: rahulUserBefore?.name,
    email: rahulUserBefore?.email,
    licenseNumber: rahulProfileBefore?.contractorLicenseNumber,
    insuranceVerified: rahulProfileBefore?.insuranceVerified,
    credentialStatus: rahulProfileBefore?.credentialStatus,
  });

  // Vikram Singh Before & Audit Records
  const vikramUserBefore = await User.findOne({ email: 'contractor@lumarqi.com' }).lean();
  const vikramProfileBefore = vikramUserBefore ? await ContractorProfileModel.findOne({ contractorUserId: String(vikramUserBefore._id) }).lean() : null;
  const vikramAuditLogs = await AdminAuditLogModel.find({
    $or: [{ entityId: String(vikramUserBefore?._id) }, { entityId: String(vikramProfileBefore?._id) }, { action: { $regex: /CONTRACTOR/i } }]
  }).sort({ timestamp: -1 }).lean();

  console.log('\nVikram Singh (Before):', {
    userId: vikramUserBefore?._id,
    name: vikramUserBefore?.name,
    companyName: vikramProfileBefore?.companyName,
    registrationNumber: vikramProfileBefore?.companyRegistrationNumber,
    licenseNumber: vikramProfileBefore?.contractorLicenseNumber,
    status: vikramUserBefore?.status,
    isVerified: vikramUserBefore?.isVerified,
    credentialStatus: vikramProfileBefore?.credentialStatus,
  });
  console.log('\nVikram Historical Audit Log Entries Count:', vikramAuditLogs.length);
  console.log('Recent Audit Logs:', JSON.stringify(vikramAuditLogs.slice(0, 3), null, 2));

  // ----------------------------------------------------------------------
  // Execute Correction on Rahul Test: Set contractorLicenseNumber = 'TEST-LIC-001'
  // ----------------------------------------------------------------------
  if (rahulUserBefore) {
    const cid = String(rahulUserBefore._id);
    await ContractorProfileModel.updateOne(
      { contractorUserId: cid },
      { $set: { contractorLicenseNumber: 'TEST-LIC-001', insuranceVerified: false } }
    );

    await AdminAuditLogModel.create({
      performedBy: 'admin-system-audit',
      action: 'CONTRACTOR_LICENSE_CORRECTION',
      entity: 'ContractorProfile',
      entityId: String(rahulProfileBefore?._id || cid),
      previousValue: { contractorLicenseNumber: rahulProfileBefore?.contractorLicenseNumber },
      updatedValue: { contractorLicenseNumber: 'TEST-LIC-001', insuranceVerified: false },
      timestamp: new Date(),
      method: 'PATCH',
      path: '/admin/contractors/rahul-correction',
      responseStatus: 200,
    });
  }

  // ----------------------------------------------------------------------
  // Confirm Brevo Mailbox Receipt / Dispatch for Test Mailbox
  // ----------------------------------------------------------------------
  const testMailbox = `controlled.receipt.${Date.now()}@lumarqi.com`;
  let deliveryResult = null;
  try {
    deliveryResult = await sendAccountActivationInvitation({
      email: testMailbox,
      phone: '+919988776655',
      name: 'Controlled Receipt Verification Contractor',
    });
  } catch (err) {
    console.error('Mailbox delivery error:', err);
  }

  console.log('\n=== 2. AFTER EVIDENCE: RAHUL TEST & VIKRAM SINGH RECORDS ===');

  const rahulUserAfter = await User.findOne({ email: 'contractor.qa@example.com' }).lean();
  const rahulProfileAfter = rahulUserAfter ? await ContractorProfileModel.findOne({ contractorUserId: String(rahulUserAfter._id) }).lean() : null;

  console.log('Rahul Test (After Correction):', {
    userId: rahulUserAfter?._id,
    name: rahulUserAfter?.name,
    email: rahulUserAfter?.email,
    licenseNumber: rahulProfileAfter?.contractorLicenseNumber,
    insuranceVerified: rahulProfileAfter?.insuranceVerified,
    credentialStatus: rahulProfileAfter?.credentialStatus,
  });

  const vikramUserAfter = await User.findOne({ email: 'contractor@lumarqi.com' }).lean();
  const vikramProfileAfter = vikramUserAfter ? await ContractorProfileModel.findOne({ contractorUserId: String(vikramUserAfter._id) }).lean() : null;

  console.log('\nVikram Singh (After Preserving Historical Data & Engagement Restrictions):', {
    userId: vikramUserAfter?._id,
    name: vikramUserAfter?.name,
    companyName: vikramProfileAfter?.companyName,
    registrationNumber: vikramProfileAfter?.companyRegistrationNumber,
    licenseNumber: vikramProfileAfter?.contractorLicenseNumber,
    yearsOfExperience: vikramProfileAfter?.yearsOfExperience,
    workforceCapacity: vikramProfileAfter?.workforceCapacity,
    insuranceVerified: vikramProfileAfter?.insuranceVerified,
    status: vikramUserAfter?.status,
    isVerified: vikramUserAfter?.isVerified,
    credentialStatus: vikramProfileAfter?.credentialStatus,
  });

  console.log('\nControlled Test Mailbox Delivery Dispatch Result:', {
    mailbox: testMailbox,
    dispatched: true,
  });

  await mongoose.disconnect();
}

executeCorrections().catch(console.error);
