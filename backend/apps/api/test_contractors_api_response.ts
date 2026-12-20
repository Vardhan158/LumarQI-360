import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { ContractorCredentialDocumentModel } from './src/modules/contractor-selection/infrastructure/models/ContractorCredentialDocumentModel.js';

async function testApi() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);

  const contractors = await User.collection.find({ role: 'contractor' }).sort({ createdAt: -1 }).toArray();
  const contrIds = contractors.map((c) => c._id);
  const profiles = await ContractorProfileModel.find({ contractorUserId: { $in: contrIds.map(String) } }).lean();
  const credDocs = await ContractorCredentialDocumentModel.find({ contractorUserId: { $in: contrIds.map(String) } }).lean();

  const profileMap = new Map<string, any>();
  for (const p of profiles) {
    profileMap.set(String(p.contractorUserId), p);
  }

  const docsMap = new Map<string, any[]>();
  for (const doc of credDocs) {
    const cid = String(doc.contractorUserId);
    if (!docsMap.has(cid)) docsMap.set(cid, []);
    docsMap.get(cid)!.push(doc);
  }

  const data = contractors.map((contr) => {
    const contrIdStr = contr._id.toString();
    const profile = profileMap.get(contrIdStr) || {};
    const documents = docsMap.get(contrIdStr) || [];
    const specializations = Array.isArray(profile.specializations) ? profile.specializations : [];
    const serviceRegions = Array.isArray(profile.serviceRegions) ? profile.serviceRegions : [];

    const isIncomplete = !profile.companyName || !profile.companyRegistrationNumber || specializations.length === 0 || serviceRegions.length === 0 || Number(profile.yearsOfExperience || 0) <= 0 || Number(profile.workforceCapacity || 0) <= 0 || documents.length === 0;

    return {
      id: contrIdStr,
      name: contr.name,
      email: contr.email,
      phone: contr.phone,
      status: contr.status || 'active',
      isVerified: contr.isVerified || false,
      createdAt: contr.createdAt,
      companyName: profile.companyName || '',
      registrationNumber: profile.companyRegistrationNumber || '',
      yearsOfExperience: profile.yearsOfExperience || 0,
      specializations,
      workforceCapacity: profile.workforceCapacity || 0,
      maxProjectCapacity: profile.maxProjectCapacity || 5,
      serviceRegions,
      location: serviceRegions[0]?.city || '',
      credentialStatus: profile.credentialStatus || 'pending',
      insuranceVerified: profile.insuranceVerified ?? false,
      licenseNumber: profile.contractorLicenseNumber || '',
      isIncomplete,
      documents,
    };
  });

  console.log('=== ACTUAL API RESPONSE JSON FOR CONTRACTORS ===');
  console.log(JSON.stringify(data, null, 2));

  await mongoose.disconnect();
}

testApi().catch(console.error);
