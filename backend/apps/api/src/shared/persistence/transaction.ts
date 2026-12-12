import mongoose from 'mongoose';
import type { ClientSession } from 'mongoose';
export async function transact<T>(work:(session:ClientSession)=>Promise<T>):Promise<T>{
 return mongoose.connection.transaction(work,{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});
}
