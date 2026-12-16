import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { ownershipMaxFilesPerUpload, ownershipSupportedFileExtensions, parseOwnershipMultipart, validateOwnershipFile } from '../modules/customer/domain/ownershipDocuments.js';
const maxBytes = 10 * 1024 * 1024;
const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n');
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x00, 0xff, 0xd9]);
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x08, 0x00, 0xff, 0xd9]);
const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);
function file(filename, mimeType, bytes) {
    return { filename, mimeType, bytes };
}
describe('ownership evidence file validation', () => {
    it('publishes upload restrictions from the same rules used by backend validation', () => {
        expect(ownershipSupportedFileExtensions).toEqual(['.pdf', '.jpg', '.jpeg', '.png']);
        expect(ownershipMaxFilesPerUpload).toBe(5);
    });
    it('accepts supported PDF, JPG, JPEG and PNG files', () => {
        expect(validateOwnershipFile(file('title.pdf', 'application/pdf', pdf), maxBytes)).toBeNull();
        expect(validateOwnershipFile(file('site.jpg', 'image/jpeg', jpg), maxBytes)).toBeNull();
        expect(validateOwnershipFile(file('site.jpeg', 'image/jpeg', jpeg), maxBytes)).toBeNull();
        expect(validateOwnershipFile(file('plan.png', 'image/png', png), maxBytes)).toBeNull();
    });
    it('rejects bad signatures, renamed types, corrupt, empty, and oversized files', () => {
        expect(validateOwnershipFile(file('bad.pdf', 'application/pdf', Buffer.from('not a PDF %%EOF')), maxBytes)).toContain('contents do not match');
        expect(validateOwnershipFile(file('renamed.pdf', 'application/pdf', png), maxBytes)).toContain('contents do not match');
        expect(validateOwnershipFile(file('corrupt.pdf', 'application/pdf', Buffer.from('%PDF-1.7 without eof')), maxBytes)).toContain('incomplete or malformed');
        expect(validateOwnershipFile(file('empty.pdf', 'application/pdf', Buffer.alloc(0)), maxBytes)).toContain('between 1 byte');
        expect(validateOwnershipFile(file('large.pdf', 'application/pdf', Buffer.alloc(maxBytes + 1, 0x41)), maxBytes)).toContain(`${maxBytes} bytes`);
        expect(validateOwnershipFile(file('mime.pdf', 'image/png', pdf), maxBytes)).toContain('MIME type');
        expect(validateOwnershipFile(file('corrupt.png', 'image/png', Buffer.concat([png, Buffer.from([1])])), maxBytes)).toContain('contents do not match');
    });
    it('rejects ownership uploads without an authenticated user', async () => {
        const response = await request(app).post('/api/v1/customer/projects/507f1f77bcf86cd799439011/ownership-documents');
        expect(response.status).toBe(401);
    });
    it('exposes the ownership review queue only through the authenticated reviewer endpoint', async () => {
        const response = await request(app).get('/api/v1/customer/ownership-reviews');
        expect(response.status).toBe(401);
    });
    it('preserves binary file bytes and multipart fields during parsing', () => {
        const boundary = 'ownership-boundary-123';
        const body = Buffer.concat([
            Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="documentType"\r\n\r\nTitle Deed\r\n--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="title.pdf"\r\nContent-Type: application/pdf\r\n\r\n`),
            pdf,
            Buffer.from(`\r\n--${boundary}--\r\n`),
        ]);
        const parsed = parseOwnershipMultipart(body, `multipart/form-data; boundary=${boundary}`);
        expect(parsed.fields.documentType).toBe('Title Deed');
        expect(parsed.files).toHaveLength(1);
        expect(parsed.files[0].mimeType).toBe('application/pdf');
        expect(parsed.files[0].bytes.equals(pdf)).toBe(true);
        expect(validateOwnershipFile(parsed.files[0], maxBytes)).toBeNull();
    });
    it('recognizes a multipart request containing more than five files for route rejection', () => {
        const boundary = 'ownership-many-files';
        const parts = Array.from({ length: 6 }, (_, index) => Buffer.concat([
            Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="${index}.pdf"\r\nContent-Type: application/pdf\r\n\r\n`),
            pdf,
            Buffer.from('\r\n'),
        ]));
        const parsed = parseOwnershipMultipart(Buffer.concat([...parts, Buffer.from(`--${boundary}--\r\n`)]), `multipart/form-data; boundary=${boundary}`);
        expect(parsed.files).toHaveLength(6);
    });
});
