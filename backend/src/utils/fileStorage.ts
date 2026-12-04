import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ALLOWED_IMAGE_MIME_TYPES } from '../constants/domain.js';
import { badRequest, payloadTooLarge } from './errors.js';

export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export function detectImageMimeFromMagicBytes(buf: Buffer): SupportedImageMime | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

function mimeToExt(mime: SupportedImageMime): string {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/png') return 'png';
  return 'webp';
}

export function saveValidatedImageBuffer(options: {
  buffer: Buffer;
  declaredMime?: string;
  uploadDir: string;
  maxBytes: number;
}): { url: string; mimeType: SupportedImageMime; sizeBytes: number } {
  const { buffer, declaredMime, uploadDir, maxBytes } = options;

  if (buffer.length === 0) {
    throw badRequest('Uploaded image is empty.', 'INVALID_IMAGE');
  }
  if (buffer.length > maxBytes) {
    throw payloadTooLarge(
      `Image size exceeds maximum limit of ${Math.round(maxBytes / (1024 * 1024))} MB.`
    );
  }
  if (declaredMime && !ALLOWED_IMAGE_MIME_TYPES.has(declaredMime)) {
    throw badRequest(
      'Unsupported image format. Please upload a JPG, PNG, or WebP photo.',
      'INVALID_IMAGE'
    );
  }

  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  if (!detectedMime) {
    throw badRequest(
      'Invalid or corrupted image file signature. Only valid JPG, PNG, or WebP files are accepted.',
      'INVALID_IMAGE'
    );
  }
  if (declaredMime && declaredMime !== detectedMime) {
    throw badRequest(
      'Image file content does not match declared MIME type.',
      'INVALID_IMAGE'
    );
  }

  fs.mkdirSync(uploadDir, { recursive: true });
  const filename = `${crypto.randomUUID()}.${mimeToExt(detectedMime)}`;
  const dest = path.join(uploadDir, filename);
  fs.writeFileSync(dest, buffer);

  return {
    url: `/uploads/${filename}`,
    mimeType: detectedMime,
    sizeBytes: buffer.length,
  };
}

export function parseDataUrlImage(dataUrl: string): {
  declaredMime: string;
  buffer: Buffer;
} {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) {
    throw badRequest(
      'Invalid image data URL. Expected base64-encoded JPG, PNG, or WebP.',
      'INVALID_IMAGE'
    );
  }
  const declaredMime = match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  return { declaredMime, buffer };
}
