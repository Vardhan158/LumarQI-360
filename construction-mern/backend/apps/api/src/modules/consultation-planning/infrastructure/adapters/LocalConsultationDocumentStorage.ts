import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ConsultationPlanningDomainError } from '../../domain/errors.js';
import type {
  ConsultationDocumentStoragePort,
  StoredConsultationFileMetadata,
} from '../../domain/ports.js';

interface DetectedFileType {
  mimeType: string;
  extension: string;
  format: 'pdf' | 'png' | 'jpg' | 'webp' | 'dwg' | 'dxf';
}

const DEFAULT_ALLOWED_FORMATS = new Set(['pdf', 'png', 'jpg', 'webp']);

function isAsciiDxfBuffer(buffer: Buffer): boolean {
  const head = buffer.subarray(0, Math.min(buffer.length, 512)).toString('utf8');
  return /(?:^|\r?\n)\s*(?:0\r?\nSECTION\r?\n|999\r?\n[^\r\n]*\r?\n\s*0\r?\nSECTION\r?\n)/i.test(
    head
  );
}

function detectFileTypeByMagicBytes(buffer: Buffer): DetectedFileType | null {
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { mimeType: 'application/pdf', extension: '.pdf', format: 'pdf' };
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
    return { mimeType: 'image/png', extension: '.png', format: 'png' };
  }
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { mimeType: 'image/jpeg', extension: '.jpg', format: 'jpg' };
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: '.webp', format: 'webp' };
  }
  if (
    buffer.length >= 6 &&
    /^AC10\d\d$/.test(buffer.subarray(0, 6).toString('ascii'))
  ) {
    return { mimeType: 'application/acad', extension: '.dwg', format: 'dwg' };
  }
  if (
    (buffer.length >= 18 &&
      buffer.subarray(0, 18).toString('ascii') === 'AutoCAD Binary DXF') ||
    isAsciiDxfBuffer(buffer)
  ) {
    return { mimeType: 'application/dxf', extension: '.dxf', format: 'dxf' };
  }
  return null;
}

function isMimeCompatible(detected: DetectedFileType, declaredMimeType: string, originalName: string): boolean {
  const normalizedDeclared = (declaredMimeType || '').toLowerCase();
  const ext = path.extname(originalName || '').toLowerCase();
  if (!normalizedDeclared || normalizedDeclared === 'application/octet-stream') {
    if (detected.format === 'dwg' || detected.format === 'dxf') {
      return !ext || ext === detected.extension;
    }
    return true;
  }
  if (detected.format === 'jpg') {
    return normalizedDeclared === 'image/jpeg' || normalizedDeclared === 'image/jpg';
  }
  if (detected.format === 'dwg') {
    return (
      normalizedDeclared === 'application/acad' ||
      normalizedDeclared === 'application/dwg' ||
      normalizedDeclared === 'application/x-dwg' ||
      normalizedDeclared === 'image/vnd.dwg' ||
      normalizedDeclared === 'image/x-dwg'
    );
  }
  if (detected.format === 'dxf') {
    return (
      normalizedDeclared === 'application/dxf' ||
      normalizedDeclared === 'application/x-dxf' ||
      normalizedDeclared === 'image/vnd.dxf' ||
      normalizedDeclared === 'image/x-dxf' ||
      normalizedDeclared === 'text/plain'
    );
  }
  return normalizedDeclared === detected.mimeType;
}

export class LocalConsultationDocumentStorage implements ConsultationDocumentStoragePort {
  private readonly rootDir: string;
  private readonly maxBytes: number;

  constructor(rootDir: string, maxBytes: number) {
    this.rootDir = path.resolve(rootDir, 'consultations');
    this.maxBytes = maxBytes;
  }

  private resolveSafePath(storageKey: string): string {
    const normalized = storageKey.replace(/\\/g, '/');
    const resolved = path.resolve(this.rootDir, normalized);
    const relative = path.relative(this.rootDir, resolved);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new ConsultationPlanningDomainError(
        'Invalid consultation document storage key.',
        400,
        'INVALID_STORAGE_KEY'
      );
    }
    return resolved;
  }

  async saveFile(input: {
    projectId: string;
    originalFileName: string;
    declaredMimeType: string;
    buffer: Buffer;
    allowedFormats?: readonly string[];
    maxBytesOverride?: number;
    subFolder?: string;
  }): Promise<StoredConsultationFileMetadata> {
    const effectiveMaxBytes = input.maxBytesOverride ?? this.maxBytes;
    const allowedFormats = input.allowedFormats?.length
      ? new Set(input.allowedFormats.map((f) => f.trim().toLowerCase()))
      : DEFAULT_ALLOWED_FORMATS;

    if (!input.buffer || input.buffer.length === 0) {
      throw new ConsultationPlanningDomainError('Uploaded file is empty.', 400, 'EMPTY_FILE');
    }
    if (input.buffer.length > effectiveMaxBytes) {
      throw new ConsultationPlanningDomainError(
        `File exceeds maximum allowed size of ${Math.round(effectiveMaxBytes / (1024 * 1024))} MB.`,
        413,
        'FILE_TOO_LARGE'
      );
    }

    const detected = detectFileTypeByMagicBytes(input.buffer);
    if (!detected || !allowedFormats.has(detected.format)) {
      throw new ConsultationPlanningDomainError(
        `Unsupported file content. Accepted formats: ${[...allowedFormats].map((f) => f.toUpperCase()).join(', ')}.`,
        400,
        'INVALID_FILE_TYPE'
      );
    }

    if (!isMimeCompatible(detected, input.declaredMimeType, input.originalFileName)) {
      throw new ConsultationPlanningDomainError(
        'Declared file MIME type does not match actual file signature.',
        400,
        'MIME_MISMATCH'
      );
    }

    const safeProjectFolder = input.projectId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeProjectFolder) {
      throw new ConsultationPlanningDomainError('Invalid project scope.', 400, 'VALIDATION_ERROR');
    }

    const safeSubFolder = input.subFolder
      ? input.subFolder.replace(/[^a-zA-Z0-9_-]/g, '')
      : '';
    const storageKey = safeSubFolder
      ? `${safeSubFolder}/${safeProjectFolder}/${crypto.randomUUID()}${detected.extension}`
      : `${safeProjectFolder}/${crypto.randomUUID()}${detected.extension}`;
    const targetPath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, input.buffer, { mode: 0o600 });

    const sha256 = crypto.createHash('sha256').update(input.buffer).digest('hex');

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
      throw new ConsultationPlanningDomainError(
        'Stored consultation document could not be retrieved.',
        404,
        'DOCUMENT_FILE_MISSING'
      );
    }
  }
}
