import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { User } from './src/modules/auth/domain/User.js';
import { CustomerProject } from './src/modules/customer/domain/CustomerProject.js';

async function verifyStrictOwnerIdOwnership() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) process.exit(1);

  await mongoose.connect(mongoUri);

  const customers = await User.find({ role: 'client' }).lean();
  const projects = await CustomerProject.find({}).lean();

  const orphanedProjects: any[] = [];
  const assignedByOwner = new Map<string, any[]>();

  for (const p of projects as any[]) {
    let assigned = false;
    if (p.ownerId != null) {
      const ownerId = String(p.ownerId).trim();
      const matched = customers.find(c => String(c._id) === ownerId);
      if (matched) {
        const custId = String(matched._id);
        if (!assignedByOwner.has(custId)) assignedByOwner.set(custId, []);
        assignedByOwner.get(custId)!.push(p);
        assigned = true;
      }
    }

    if (!assigned) {
      orphanedProjects.push({
        projectId: String(p._id),
        projectName: p.name,
        ownerId: p.ownerId,
        customerEmail: p.customerEmail,
        reason: 'Missing or invalid authoritative ownerId reference - flagged for Admin review',
      });
    }
  }

  console.log('=== STRICT AUTHORITATIVE (ownerId ONLY) OWNERSHIP REPORT ===');
  for (const cust of customers as any[]) {
    const custProjects = assignedByOwner.get(String(cust._id)) || [];
    console.log(`Customer: ${cust.name} (${cust.email}) -> Authoritative Project Count: ${custProjects.length}`);
    custProjects.forEach(p => console.log(`   - "${p.name}" (ownerId: ${p.ownerId})`));
  }

  console.log(`\nFlagged Orphaned / Invalid Ownership Records for Admin Review: ${orphanedProjects.length}`);
  orphanedProjects.forEach(o => console.log(`   - Project "${o.projectName}" (ID: ${o.projectId}) has invalid ownerId: ${o.ownerId} -> Reason: ${o.reason}`));

  await mongoose.disconnect();
}

verifyStrictOwnerIdOwnership().catch(console.error);
