import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { ContractorCredentialDocumentModel } from './src/modules/contractor-selection/infrastructure/models/ContractorCredentialDocumentModel.js';
import { AdminAuditLogModel } from './src/modules/admin/infrastructure/AdminAuditLogModel.js';

async function auditAndCorrect() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);

  const contractors = await User.find({ role: 'contractor' }).lean();
  console.log('=== CONTRACTOR ACCOUNTS BEFORE AUDIT CORRECTION ===');
  console.log(JSON.stringify(contractors, null, 2));

  for (const contr of contractors) {
    const cid = String(contr._id);
    const profile = await ContractorProfileModel.findOne({ contractorUserId: cid });
    const docCount = await ContractorCredentialDocumentModel.countDocuments({ contractorUserId: cid });

    // If contractor has 0 credential documents or no explicit activation, ensure status is pending/unverified
    if (docCount === 0) {
      console.log(`\nCorrecting unverified/doc-less contractor account: ${contr.email} (${contr._id})`);

      const prevUserStatus = contr.status;
      const prevUserVerified = contr.isVerified;

      await User.updateOne(
        { _id: contr._id },
        { $set: { status: 'pending', isVerified: false } }
      );

      if (profile) {
        await ContractorProfileModel.updateOne(
          { contractorUserId: cid },
          { $set: { credentialStatus: 'pending_verification', status: 'pending' } }
        );
      } else {
        await ContractorProfileModel.create({
          contractorUserId: cid,
          companyName: contr.name || 'Contractor Practice',
          companyRegistrationNumber: 'PENDING_REGISTRATION',
          contractorLicenseNumber: 'PENDING_LICENSE',
          yearsOfExperience: 0,
          workforceCapacity: 0,
          maxProjectCapacity: 5,
          specializations: [],
          serviceRegions: [{ city: 'Bengaluru', country: 'India' }],
          credentialStatus: 'pending_verification',
          status: 'pending',
          insuranceVerified: false,
        });
      }

      // Record audit entry
      await AdminAuditLogModel.create({
        performedBy: 'admin-system-audit',
        action: 'CONTRACTOR_ONBOARDING_STATUS_CORRECTION',
        entity: 'User',
        entityId: cid,
        previousValue: { status: prevUserStatus, isVerified: prevUserVerified },
        updatedValue: { status: 'pending', isVerified: false, credentialStatus: 'pending_verification' },
        timestamp: new Date(),
        method: 'PATCH',
        path: '/admin/contractors/audit-correction',
        responseStatus: 200,
      });

      console.log(`Account ${contr.email} corrected to status="pending", isVerified=false, credentialStatus="pending_verification". Audit log recorded.`);
    }
  }

  const updatedContractors = await User.find({ role: 'contractor' }).lean();
  console.log('\n=== CONTRACTOR ACCOUNTS AFTER AUDIT CORRECTION ===');
  console.log(JSON.stringify(updatedContractors, null, 2));

  await mongoose.disconnect();
}

auditAndCorrect().catch(console.error);
