import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { SelectionDomainError } from '../domain/errors.js';
import type {
  RequestDocumentStorage,
  StoredRequestFileMetadata,
} from '../domain/ports.js';

interface DetectedFileType {
  mimeType: string;
  extension: string;
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

function detectFileTypeByMagicBytes(buffer: Buffer): DetectedFileType | null {
  if (
    buffer.length >= 5 &&
    buffer.subarray(0, 5).toString('ascii') === '%PDF-'
  ) {
    return { mimeType: 'application/pdf', extension: '.pdf' };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: '.png' };
  }
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { mimeType: 'image/jpeg', extension: '.jpg' };
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: '.webp' };
  }
  return null;
}

export class LocalRequestDocumentStorage implements RequestDocumentStorage {
  private readonly rootDir: string;
  private readonly maxBytes: number;

  constructor(rootDir: string, maxBytes: number) {
    this.rootDir = path.resolve(rootDir, 'project-requests');
    this.maxBytes = maxBytes;
  }

  private resolveSafePath(storageKey: string): string {
    const normalized = storageKey.replace(/\\/g, '/');
    const resolved = path.resolve(this.rootDir, normalized);
    const relative = path.relative(this.rootDir, resolved);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new SelectionDomainError(
        'Invalid document storage path',
        400,
        'INVALID_STORAGE_KEY',
      );
    }
    return resolved;
  }

  async saveFile(input: {
    ownerUserId: string;
    originalFileName: string;
    declaredMimeType: string;
    buffer: Buffer;
  }): Promise<StoredRequestFileMetadata> {
    if (!input.buffer || input.buffer.length === 0) {
      throw new SelectionDomainError(
        'Uploaded file is empty',
        400,
        'EMPTY_FILE',
      );
    }
    if (input.buffer.length > this.maxBytes) {
      throw new SelectionDomainError(
        `File exceeds maximum allowed size of ${Math.round(this.maxBytes / (1024 * 1024))} MB`,
        413,
        'FILE_TOO_LARGE',
      );
    }

    const detected = detectFileTypeByMagicBytes(input.buffer);
    if (!detected) {
      throw new SelectionDomainError(
        'Unsupported or invalid file content. Only PDF, PNG, JPEG, and WEBP documents are accepted.',
        400,
        'INVALID_FILE_TYPE',
      );
    }

    const normalizedDeclared = (input.declaredMimeType || '').toLowerCase();
    const compatibleMime =
      normalizedDeclared === '' ||
      normalizedDeclared === 'application/octet-stream' ||
      normalizedDeclared === detected.mimeType ||
      (normalizedDeclared === 'image/jpg' &&
        detected.mimeType === 'image/jpeg');

    if (!compatibleMime || !ALLOWED_MIME_TYPES.has(detected.mimeType)) {
      throw new SelectionDomainError(
        'Declared file MIME type does not match actual file signature.',
        400,
        'MIME_MISMATCH',
      );
    }

    const safeOwnerFolder = input.ownerUserId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeOwnerFolder) {
      throw new SelectionDomainError(
        'Invalid owner identifier',
        400,
        'VALIDATION_ERROR',
      );
    }

    const storageKey = `${safeOwnerFolder}/${crypto.randomUUID()}${detected.extension}`;
    const targetPath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, input.buffer, { mode: 0o600 });

    const sha256 = crypto
      .createHash('sha256')
      .update(input.buffer)
      .digest('hex');

    return {
      storageKey,
      mimeType: detected.mimeType,
      sizeBytes: input.buffer.length,
      sha256,
    };
  }

  async readFile(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      return await fs.readFile(targetPath);
    } catch {
      throw new SelectionDomainError(
        'Stored project request document could not be retrieved',
        404,
        'DOCUMENT_FILE_MISSING',
      );
    }
  }

  async deleteFile(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    await fs.unlink(targetPath).catch(() => undefined);
  }
}
