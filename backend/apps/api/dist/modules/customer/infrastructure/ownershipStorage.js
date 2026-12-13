import { GridFSBucket, ObjectId } from 'mongodb';
import mongoose from 'mongoose';
function bucket() {
    const db = mongoose.connection.db;
    if (!db)
        throw new Error('Private document storage is unavailable');
    return new GridFSBucket(db, { bucketName: 'ownershipEvidence' });
}
export async function storeOwnershipFile(bytes, storageName, metadata) {
    const store = bucket();
    const upload = store.openUploadStream(storageName, {
        contentType: 'application/octet-stream',
        metadata,
    });
    await new Promise((resolve, reject) => {
        upload.once('finish', resolve);
        upload.once('error', reject);
        upload.end(bytes);
    });
    return String(upload.id);
}
export async function deleteOwnershipFile(storageId) {
    await bucket().delete(new ObjectId(storageId));
}
export async function streamOwnershipFile(storageId, onStream, onError) {
    const stream = bucket().openDownloadStream(new ObjectId(storageId));
    stream.once('error', onError);
    onStream(stream);
}
export async function readOwnershipFileBuffer(storageId) {
    const stream = bucket().openDownloadStream(new ObjectId(storageId));
    const chunks = [];
    return new Promise((resolve, reject) => {
        stream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        stream.once('error', reject);
        stream.once('end', () => resolve(Buffer.concat(chunks)));
    });
}
