import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from './src/modules/auth/domain/User.js';
import { ContractorProfileModel } from './src/modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { ContractorCredentialDocumentModel } from './src/modules/contractor-selection/infrastructure/models/ContractorCredentialDocumentModel.js';

async function queryApex() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);

  const user = await User.findOne({ role: 'contractor' }).lean();
  const profile = user ? await ContractorProfileModel.findOne({ contractorUserId: String(user._id) }).lean() : null;
  const docs = user ? await ContractorCredentialDocumentModel.find({ contractorUserId: String(user._id) }).lean() : [];

  console.log('=== MONGODB RECORD FOR CONTRACTOR ===');
  console.log('User Document:', user);
  console.log('Profile Document:', JSON.stringify(profile, null, 2));
  console.log('Docs Count:', docs.length);

  await mongoose.disconnect();
}

queryApex().catch(console.error);
