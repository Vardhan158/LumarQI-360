import mongoose from 'mongoose';
export async function transact(work) {
    return mongoose.connection.transaction(work, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
}
