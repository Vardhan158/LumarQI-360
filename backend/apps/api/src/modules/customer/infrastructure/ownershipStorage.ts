import mongoose from 'mongoose';
import { GridFSBucket, ObjectId } from 'mongodb';

function bucket(): GridFSBucket {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Private document storage is unavailable');
  return new GridFSBucket(db, { bucketName: 'ownershipEvidence' });
}

export async function storeOwnershipFile(bytes: Buffer, storageName: string, metadata: Record<string, unknown>): Promise<string> {
  const store = bucket();
  const upload = store.openUploadStream(storageName, { metadata: { ...metadata, contentType: 'application/octet-stream' } });
  await new Promise<void>((resolve, reject) => {
    upload.once('finish', resolve);
    upload.once('error', reject);
    upload.end(bytes);
  });
  return String(upload.id);
}

export async function deleteOwnershipFile(storageId: string): Promise<void> {
  await bucket().delete(new ObjectId(storageId));
}

export async function streamOwnershipFile(storageId: string, onStream: (stream: NodeJS.ReadableStream) => void, onError: (error: Error) => void): Promise<void> {
  const stream = bucket().openDownloadStream(new ObjectId(storageId));
  stream.once('error', onError);
  onStream(stream);
}
