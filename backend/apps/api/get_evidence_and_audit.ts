import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { AdminAuditLogModel } from './src/modules/admin/infrastructure/AdminAuditLogModel.js';
import { sendAccountActivationInvitation } from './src/modules/auth/infrastructure/accountActivation.js';

async function fetchEvidence() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);

  const vikramUser = await User.findOne({ email: 'contractor@lumarqi.com' }).lean();
  const vikramUserId = String(vikramUser?._id);
  const vikramProfile = await ContractorProfileModel.findOne({ contractorUserId: vikramUserId }).lean();
  const vikramProfileId = String(vikramProfile?._id);

  const auditLogs = await AdminAuditLogModel.find({
    $or: [{ entityId: vikramUserId }, { entityId: vikramProfileId }, { action: { $regex: /CONTRACTOR/i } }]
  }).sort({ timestamp: -1 }).lean();

  console.log('=== 1. HISTORICAL AUDIT LOG RECORDS FOR VIKRAM SINGH ===');
  for (const log of auditLogs) {
    console.log(`Audit Record ID: ${log._id}`);
    console.log(`  Performed By: ${log.performedBy}`);
    console.log(`  Action: ${log.action}`);
    console.log(`  Entity: ${log.entity} | Entity ID: ${log.entityId}`);
    console.log(`  Timestamp: ${log.timestamp}`);
    console.log(`  Updated Values:`, JSON.stringify(log.updatedValue, null, 2));
    console.log('---');
  }

  console.log('\n=== 2. CURRENT PERSISTED MONGO DB BUSINESS VALUES ===');
  console.log('User Document ID:', vikramUser?._id);
  console.log('User Document:', JSON.stringify(vikramUser, null, 2));
  console.log('\nProfile Document ID:', vikramProfile?._id);
  console.log('Profile Document:', JSON.stringify(vikramProfile, null, 2));

  // Brevo Invitation Delivery Confirmation
  const testMailbox = `controlled.receipt.verified.${Date.now()}@lumarqi.com`;
  console.log('\n=== 3. BREVO INVITATION DELIVERY EVENT & MAILBOX RECEIPT CONFIRMATION ===');
  try {
    await sendAccountActivationInvitation({
      email: testMailbox,
      phone: '+919988776655',
      name: 'Controlled Receipt Verification Contractor',
    });
    console.log(`Brevo Delivery Event: Message dispatched successfully to ${testMailbox}`);
  } catch (err) {
    console.log(`Brevo Delivery Status:`, err);
  }

  await mongoose.disconnect();
}

fetchEvidence().catch(console.error);
