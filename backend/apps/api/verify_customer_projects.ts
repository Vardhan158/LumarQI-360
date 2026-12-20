import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from './src/modules/auth/domain/User.js';
import { CustomerProject } from './src/modules/customer/domain/CustomerProject.js';

async function verifyCustomerProjects() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);
  const proj = await CustomerProject.findOne({ name: 'Modern Horizon Villa' }).lean();
  console.log('Project Document:', JSON.stringify(proj, null, 2));

  await mongoose.disconnect();
}

verifyCustomerProjects().catch(console.error);
