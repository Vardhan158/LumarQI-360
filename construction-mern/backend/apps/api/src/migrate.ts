import mongoose from 'mongoose';
import {config} from './config.js';
import {Membership,Audit,Outbox,Idempotency} from './shared/persistence/records.js';
await mongoose.connect(config.MONGO_URI,{autoIndex:false});
try {for(const model of [Membership,Audit,Outbox,Idempotency]){await model.createCollection();await model.createIndexes();}}finally{await mongoose.disconnect();}
