import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { ContractorCredentialDocumentModel } from './src/modules/contractor-selection/infrastructure/models/ContractorCredentialDocumentModel.js';

async function investigate() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);

  const contractorUsers = await User.find({ role: 'contractor' }).lean();
  console.log('=== ALL CONTRACTOR USERS ===');
  console.log(JSON.stringify(contractorUsers, null, 2));

  const allProfiles = await ContractorProfileModel.find({}).lean();
  console.log('=== ALL CONTRACTOR PROFILES IN MONGO ===');
  console.log(JSON.stringify(allProfiles, null, 2));

  const allDocs = await ContractorCredentialDocumentModel.find({}).lean();
  console.log('=== ALL CONTRACTOR CREDENTIAL DOCS IN MONGO ===');
  console.log(JSON.stringify(allDocs, null, 2));

  await mongoose.disconnect();
}

investigate().catch(console.error);
