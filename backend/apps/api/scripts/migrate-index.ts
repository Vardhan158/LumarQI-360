import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
dotenv.config();

import { ConsultationAppointmentModel } from '../src/modules/consultation-planning/infrastructure/models/ConsultationAppointmentModel.js';

function getUtcEpochMinutes(dateStr: string, timeStr: string, timeZone: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  const targetTime = Date.UTC(year, month - 1, day, hour, minute);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric',
    hour12: false
  });
  let guessEpoch = targetTime;
  for (let i = 0; i < 3; i++) {
    const parts = formatter.formatToParts(new Date(guessEpoch));
    const p: Record<string, string> = {};
    for (const part of parts) p[part.type] = part.value;
    let h = parseInt(p.hour, 10);
    if (h === 24) h = 0;
    const guessLocalTime = Date.UTC(
      parseInt(p.year, 10), parseInt(p.month, 10) - 1, parseInt(p.day, 10),
      h, parseInt(p.minute, 10)
    );
    const diff = targetTime - guessLocalTime;
    if (diff === 0) break;
    guessEpoch += diff;
  }
  return Math.floor(guessEpoch / 60000);
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/construction-mern');
  console.log('Connected to DB');

  try {
    await ConsultationAppointmentModel.collection.dropIndex('uniq_active_architect_consultation_slot');
    console.log('Dropped old index');
  } catch {
    console.log('Old index not found or already dropped');
  }

  const docs = await ConsultationAppointmentModel.find({});
  let updated = 0;
  for (const doc of docs) {
    if (doc.consultationDate && doc.startTime && doc.endTime && doc.timezone) {
      const sMin = getUtcEpochMinutes(doc.consultationDate, doc.startTime, doc.timezone);
      const eMin = getUtcEpochMinutes(doc.consultationDate, doc.endTime, doc.timezone);
      if (sMin < eMin) {
        const minutes = [];
        for (let i = sMin; i < eMin; i++) minutes.push(i);
        await ConsultationAppointmentModel.collection.updateOne(
          { _id: doc._id },
          { $set: { activeMinutes: minutes } }
        );
        updated++;
      }
    }
  }
  console.log(`Backfilled activeMinutes for ${updated} documents.`);

  try {
    await ConsultationAppointmentModel.syncIndexes();
    console.log('Indexes synced successfully!');
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    console.log('Error syncing indexes (likely existing conflict):', message);
  }

  console.log('Migration complete');
  process.exit(0);
}

run().catch(console.error);
