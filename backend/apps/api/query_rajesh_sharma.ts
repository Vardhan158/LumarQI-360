import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from './src/modules/auth/domain/User.js';
import { ArchitectProfileModel } from './src/modules/onboarding/infrastructure/models/ArchitectProfileModel.js';

async function queryArchitect() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);

  const user = await User.findOne({ name: { $regex: /Rajesh Sharma/i } }).lean();
  if (!user) {
    console.log('User Ar. Rajesh Sharma not found.');
    await mongoose.disconnect();
    return;
  }

  const profile = await ArchitectProfileModel.findOne({ userId: String(user._id) }).lean();

  console.log('=== MONGODB RECORD FOR AR. RAJESH SHARMA ===');
  console.log('User Document:', { id: user._id, name: user.name, email: user.email, role: user.role });
  console.log('Profile Document:', JSON.stringify(profile, null, 2));

  await mongoose.disconnect();
}

queryArchitect().catch(console.error);
