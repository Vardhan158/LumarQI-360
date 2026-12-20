import mongoose from 'mongoose';
import { config } from './config.js';
import { Membership, Audit, Outbox, Idempotency } from './shared/persistence/records.js';
import { CustomerProject } from './modules/customer/domain/CustomerProject.js';
import { User } from './modules/auth/domain/User.js';
import { migrateInteriorScopeVersionIndex } from './modules/interior-design/infrastructure/migrations/migrateInteriorScopeVersionIndex.js';
import { migrateInteriorAcceptanceDecisionIndexes } from './modules/interior-design/infrastructure/migrations/migrateInteriorAcceptanceDecisionIndexes.js';
await mongoose.connect(config.MONGO_URI, { autoIndex: false });
try {
    for (const model of [Membership, Audit, Outbox, Idempotency]) {
        await model.createCollection();
        await model.createIndexes();
    }
    await CustomerProject.createIndexes();
    await User.createIndexes();
    await migrateInteriorScopeVersionIndex();
    await migrateInteriorAcceptanceDecisionIndexes();
}
finally {
    await mongoose.disconnect();
}
