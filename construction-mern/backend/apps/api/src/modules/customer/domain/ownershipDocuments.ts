export interface UploadedOwnershipFile {
  filename: string;
  mimeType: string;
  bytes: Buffer;
}

export interface ParsedOwnershipMultipart {
  fields: Record<string, string>;
  files: UploadedOwnershipFile[];
}

export function parseOwnershipMultipart(
  body: Buffer,
  contentType: string | undefined
): ParsedOwnershipMultipart {
  const boundaryMatch = contentType?.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  const boundary = boundaryMatch?.[1] || boundaryMatch?.[2]?.trim();
  if (!boundary || !body.length) throw new Error('A multipart/form-data body is required');
  const marker = Buffer.from(`--${boundary}`);
  const separator = Buffer.from('\r\n\r\n');
  const crlf = Buffer.from('\r\n');
  const delimiter = Buffer.concat([crlf, marker]);
  const fields: Record<string, string> = {};
  const files: UploadedOwnershipFile[] = [];
  let cursor = body.indexOf(marker);
  while (cursor >= 0) {
    cursor += marker.length;
    if (body.subarray(cursor, cursor + 2).toString() === '--') break;
    if (body.subarray(cursor, cursor + 2).equals(crlf)) cursor += 2;
    const headerEnd = body.indexOf(separator, cursor);
    if (headerEnd < 0) throw new Error('Malformed multipart part headers');
    const headers = body.subarray(cursor, headerEnd).toString('latin1');
    const disposition = headers.match(/content-disposition:\s*form-data;([^\r\n]+)/i)?.[1] || '';
    const fieldName = disposition.match(/(?:^|;)\s*name="([^"]+)"/i)?.[1];
    const filename = disposition.match(/(?:^|;)\s*filename="([^"]*)"/i)?.[1];
    const dataStart = headerEnd + separator.length;
    const nextMarker = body.indexOf(delimiter, dataStart);
    if (nextMarker < 0) throw new Error('Malformed multipart closing boundary');
    let dataEnd = nextMarker;
    if (body.subarray(dataEnd - 2, dataEnd).equals(crlf)) dataEnd -= 2;
    const data = body.subarray(dataStart, dataEnd);
    if (filename !== undefined) {
      if (fieldName !== 'files') throw new Error('Files must use the files field');
      const mimeType =
        headers.match(/content-type:\s*([^\r\n]+)/i)?.[1]?.trim().toLowerCase() || '';
      files.push({ filename, mimeType, bytes: data });
    } else if (fieldName) {
      fields[fieldName] = data.toString('utf8');
    }
    cursor = nextMarker + crlf.length;
  }
  return { fields, files };
}

export function validateOwnershipFile(
  file: UploadedOwnershipFile,
  maxBytes: number
): string | null {
  const extension = file.filename.split('.').pop()?.toLowerCase();
  const definitions: Record<
    string,
    { mimeType: string; signature: (bytes: Buffer) => boolean }
  > = {
    pdf: {
      mimeType: 'application/pdf',
      signature: (bytes) => bytes.subarray(0, 5).toString('ascii') === '%PDF-',
    },
    jpg: {
      mimeType: 'image/jpeg',
      signature: (bytes) =>
        bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
    },
    jpeg: {
      mimeType: 'image/jpeg',
      signature: (bytes) =>
        bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
    },
    png: {
      mimeType: 'image/png',
      signature: (bytes) =>
        bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
        bytes.subarray(-12).equals(Buffer.from([0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130])),
    },
  };
  const definition = extension ? definitions[extension] : undefined;
  if (!definition) return 'Only PDF, JPEG, and PNG ownership documents are supported';
  if (file.bytes.length === 0 || file.bytes.length > maxBytes) {
    return `File must be between 1 byte and ${maxBytes} bytes`;
  }
  if (file.mimeType !== definition.mimeType) {
    return 'The file MIME type does not match its extension';
  }
  if (!definition.signature(file.bytes)) {
    return 'The file contents do not match the declared document format';
  }
  if (file.filename.length > 255 || /[\u0000-\u001f]/.test(file.filename)) {
    return 'The filename is invalid';
  }
  if (extension === 'jpg' || extension === 'jpeg') {
    if (
      file.bytes[file.bytes.length - 2] !== 0xff ||
      file.bytes[file.bytes.length - 1] !== 0xd9
    ) {
      return 'The JPEG file is incomplete or malformed';
    }
  }
  if (extension === 'pdf') {
    if (!file.bytes.subarray(Math.max(0, file.bytes.length - 2048)).includes(Buffer.from('%%EOF'))) {
      return 'The PDF file is incomplete or malformed';
    }
    const pdfText = file.bytes.toString('latin1').toLowerCase();
    if (
      ['/javascript', '/js', '/launch', '/embeddedfile', '/openaction', '/aa', '<script', '<html'].some(
        (marker) => pdfText.includes(marker)
      )
    ) {
      return 'The PDF contains unsupported active or embedded content';
    }
  }
  return null;
}
