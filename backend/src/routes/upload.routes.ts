import express, { Router, type Request, type RequestHandler, type Response } from 'express';
import type { AppConfig } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest } from '../utils/errors.js';
import {
  parseDataUrlImage,
  saveValidatedImageBuffer,
} from '../utils/fileStorage.js';

export function createUploadRouter(
  config: AppConfig,
  requireVerifiedStudent: RequestHandler
): Router {
  const router = Router();

  router.post(
    '/images',
    requireVerifiedStudent,
    express.raw({
      type: ['multipart/form-data', 'application/octet-stream'],
      limit: config.maxUploadBytes + 256 * 1024,
    }),
    express.json({ limit: '5mb' }),
    asyncHandler(async (req: Request, res: Response) => {
      const contentType = String(req.headers['content-type'] || '');

      if (contentType.includes('multipart/form-data')) {
        if (!Buffer.isBuffer(req.body)) {
          throw badRequest('Invalid multipart upload payload.', 'INVALID_IMAGE');
        }
        const webReq = new Request('http://localhost/upload', {
          method: 'POST',
          headers: { 'content-type': contentType },
          body: new Uint8Array(req.body),
        });
        const formData = await webReq.formData();
        const fileEntry = formData.get('file');
        if (!fileEntry || typeof fileEntry === 'string') {
          throw badRequest('Missing image file field "file".', 'INVALID_IMAGE');
        }
        const arrayBuf = await fileEntry.arrayBuffer();
        const saved = saveValidatedImageBuffer({
          buffer: Buffer.from(arrayBuf),
          declaredMime: fileEntry.type || undefined,
          uploadDir: config.uploadDir,
          maxBytes: config.maxUploadBytes,
        });
        res.status(201).json({ success: true, data: saved });
        return;
      }

      // JSON base64 dataUrl upload
      const body =
        typeof req.body === 'object' && req.body !== null
          ? (req.body as { dataUrl?: unknown })
          : {};
      if (typeof body.dataUrl !== 'string' || !body.dataUrl.trim()) {
        throw badRequest(
          'Provide either multipart/form-data "file" or JSON "dataUrl".',
          'INVALID_IMAGE'
        );
      }

      const { declaredMime, buffer } = parseDataUrlImage(body.dataUrl);
      const saved = saveValidatedImageBuffer({
        buffer,
        declaredMime,
        uploadDir: config.uploadDir,
        maxBytes: config.maxUploadBytes,
      });
      res.status(201).json({ success: true, data: saved });
    })
  );

  return router;
}
