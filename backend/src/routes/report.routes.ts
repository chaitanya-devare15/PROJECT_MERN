import { Router, type Request, type RequestHandler, type Response } from 'express';
import { createRateLimiter } from '../middlewares/security.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import type { ReportService } from '../services/report.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  type CreateReportBody,
  validateCreateReport,
} from '../validators/interaction.validator.js';

export function createReportRouter(
  reportService: ReportService,
  requireAuth: RequestHandler,
  requireVerifiedStudent: RequestHandler,
  nodeEnv: string
): Router {
  const router = Router();
  const reportLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: nodeEnv === 'test' ? 200 : 10,
    keyPrefix: 'reports',
  });

  router.post(
    '/',
    requireVerifiedStudent,
    reportLimiter,
    validateBody(validateCreateReport),
    asyncHandler(async (req: Request, res: Response) => {
      const body = req.validatedBody as CreateReportBody;
      const report = await reportService.submit(req.user!, body);
      res.status(201).json({ success: true, data: { report } });
    })
  );

  router.get(
    '/mine',
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const reports = await reportService.listMine(req.user!.id);
      res.status(200).json({ success: true, data: { reports } });
    })
  );

  return router;
}
