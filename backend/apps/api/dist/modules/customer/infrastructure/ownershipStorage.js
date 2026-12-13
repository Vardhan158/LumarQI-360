import mongoose from 'mongoose';
import { GridFSBucket, ObjectId } from 'mongodb';
function bucket() {
    const db = mongoose.connection.db;
    if (!db)
        throw new Error('Private document storage is unavailable');
    return new GridFSBucket(db, { bucketName: 'ownershipEvidence' });
}
export async function storeOwnershipFile(bytes, storageName, metadata) {
    const store = bucket();
    const upload = store.openUploadStream(storageName, { metadata: { ...metadata, contentType: 'application/octet-stream' } });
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
