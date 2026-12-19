import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024;

const IMAGE_MIMES = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const DOC_MIMES = {
  ...IMAGE_MIMES,
  'application/pdf': ['.pdf'],
};

function matchesMagicBytes(buffer, mimeType) {
  if (!buffer || buffer.length < 5) return false;
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export async function saveValidatedFile(file, subFolder, allowPdf = false) {
  if (!file) {
    const err = new Error('Please select a file to upload.');
    err.statusCode = 400;
    throw err;
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_SIZE_BYTES) {
    const err = new Error('File must be between 1 byte and 5 MB.');
    err.statusCode = 400;
    throw err;
  }
  const mimeType = file.mimetype.toLowerCase();
  const allowed = allowPdf ? DOC_MIMES : IMAGE_MIMES;
  const exts = allowed[mimeType];
  if (!exts) {
    const err = new Error('Unsupported file content type.');
    err.statusCode = 400;
    throw err;
  }
  const ext = path.extname(file.originalname).toLowerCase();
  if (!exts.includes(ext)) {
    const err = new Error('File extension does not match content type.');
    err.statusCode = 400;
    throw err;
  }
  if (!matchesMagicBytes(file.buffer, mimeType)) {
    const err = new Error('Invalid or corrupted file content.');
    err.statusCode = 400;
    throw err;
  }

  const targetDir = path.resolve(env.storageRoot, subFolder);
  await fs.mkdir(targetDir, { recursive: true });
  const safeName = `${randomUUID()}${ext}`;
  const absPath = path.resolve(targetDir, safeName);
  await fs.writeFile(absPath, file.buffer);

  const relPath = path.posix.join(subFolder, safeName);
  return {
    filePath: relPath,
    relativePath: relPath,
    originalFilename: path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || safeName,
    mimeType,
    fileSize: file.size,
  };
}

export function resolveStoragePath(relativePath) {
  const abs = path.resolve(env.storageRoot, relativePath);
  const rel = path.relative(env.storageRoot, abs);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    const err = new Error('Invalid storage path.');
    err.statusCode = 400;
    throw err;
  }
  return abs;
}
