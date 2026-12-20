import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { ContractorCredentialDocumentModel } from './src/modules/contractor-selection/infrastructure/models/ContractorCredentialDocumentModel.js';

async function verifyAlignment() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);

  console.log('=== 1. MONGODB COLLECTION RECORDS ===');
  const contractorUsers = await User.find({ role: 'contractor' }).lean();
  console.log(`Found ${contractorUsers.length} contractor User accounts in Mongo:`);
  for (const u of contractorUsers) {
    console.log(`- User ID: ${u._id}`);
    console.log(`  Name: "${u.name}" | Email: "${u.email}" | Phone: "${u.phone}"`);
    console.log(`  Role: "${u.role}" | Status: "${u.status}" | Verified: ${u.isVerified}`);
  }

  const contrIds = contractorUsers.map((c) => String(c._id));
  const profiles = await ContractorProfileModel.find({ contractorUserId: { $in: contrIds } }).lean();
  console.log(`\nFound ${profiles.length} ContractorProfile documents in Mongo:`);
  for (const p of profiles) {
    console.log(`- Profile ID: ${p._id} for User ID: ${p.contractorUserId}`);
    console.log(`  Company: "${p.companyName}" | Reg: "${p.companyRegistrationNumber}" | Lic: "${p.contractorLicenseNumber}"`);
    console.log(`  Experience: ${p.yearsOfExperience} | Workforce: ${p.workforceCapacity} | Regions: ${JSON.stringify(p.serviceRegions)}`);
  }

  const credDocs = await ContractorCredentialDocumentModel.find({ contractorUserId: { $in: contrIds } }).lean();
  console.log(`\nFound ${credDocs.length} ContractorCredentialDocument documents in Mongo.`);

  console.log('\n=== 2. API MAPPING OUTPUT (GET /api/v1/admin/contractors) ===');
  const profileMap = new Map<string, any>();
  for (const p of profiles) profileMap.set(String(p.contractorUserId), p);

  const docsMap = new Map<string, any[]>();
  for (const doc of credDocs) {
    const cid = String(doc.contractorUserId);
    if (!docsMap.has(cid)) docsMap.set(cid, []);
    docsMap.get(cid)!.push(doc);
  }

  const apiData = contractorUsers.map((contr) => {
    const contrIdStr = contr._id.toString();
    const profile = profileMap.get(contrIdStr) || {};
    const documents = docsMap.get(contrIdStr) || [];
    const specializations = Array.isArray(profile.specializations) ? profile.specializations : [];
    const serviceRegions = Array.isArray(profile.serviceRegions) ? profile.serviceRegions : [];

    const credentialStatus = profile.credentialStatus || (contr.isVerified ? 'verified' : 'pending');
    const companyName = profile.companyName || '';
    const registrationNumber = profile.companyRegistrationNumber || '';
    const licenseNumber = profile.contractorLicenseNumber || '';
    const yearsOfExperience = profile.yearsOfExperience || 0;
    const workforceCapacity = profile.workforceCapacity || 0;

    const isIncomplete = documents.length === 0 || !profile.companyName || !profile.companyRegistrationNumber || !profile.contractorLicenseNumber || specializations.length === 0 || serviceRegions.length === 0;

    return {
      id: contrIdStr,
      name: contr.name || '',
      email: contr.email || '',
      phone: contr.phone || '',
      status: contr.status || 'active',
      isVerified: contr.isVerified || false,
      companyName,
      registrationNumber,
      yearsOfExperience,
      specializations,
      workforceCapacity,
      maxProjectCapacity: profile.maxProjectCapacity || 0,
      serviceRegions,
      location: serviceRegions[0]?.city || '',
      credentialStatus,
      insuranceVerified: profile.insuranceVerified ?? false,
      licenseNumber,
      isIncomplete,
      documents,
    };
  });

  console.log(JSON.stringify(apiData, null, 2));

  await mongoose.disconnect();
}

verifyAlignment().catch(console.error);
