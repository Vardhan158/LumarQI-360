import { GridFSBucket, ObjectId } from 'mongodb';
import mongoose from 'mongoose';

function bucket(): GridFSBucket {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Private document storage is unavailable');
  return new GridFSBucket(db, { bucketName: 'ownershipEvidence' });
}

export async function storeOwnershipFile(
  bytes: Buffer,
  storageName: string,
  metadata: Record<string, unknown>
): Promise<string> {
  const store = bucket();
  const upload = store.openUploadStream(storageName, {
    contentType: 'application/octet-stream',
    metadata,
  });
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

export async function streamOwnershipFile(
  storageId: string,
  onStream: (stream: NodeJS.ReadableStream) => void,
  onError: (error: Error) => void
): Promise<void> {
  const stream = bucket().openDownloadStream(new ObjectId(storageId));
  stream.once('error', onError);
  onStream(stream);
}

export async function readOwnershipFileBuffer(storageId: string): Promise<Buffer> {
  const stream = bucket().openDownloadStream(new ObjectId(storageId));
  const chunks: Buffer[] = [];
  return new Promise<Buffer>((resolve, reject) => {
    stream.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    stream.once('error', reject);
    stream.once('end', () => resolve(Buffer.concat(chunks)));
  });
}
