import { Router, type RequestHandler } from 'express';
import type { RequestController } from '../controllers/request.controller.js';
import { createRateLimiter } from '../middlewares/security.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateCreateRequest } from '../validators/interaction.validator.js';

export function createRequestRouter(
  controller: RequestController,
  requireAuth: RequestHandler,
  requireVerifiedStudent: RequestHandler,
  nodeEnv: string
): Router {
  const router = Router();
  const requestLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: nodeEnv === 'test' ? 200 : 30,
    keyPrefix: 'requests',
  });

  router.get('/requests', requireAuth, asyncHandler(controller.listMine));

  router.post(
    '/listings/:listingId/requests',
    requireVerifiedStudent,
    requestLimiter,
    validateBody(validateCreateRequest),
    asyncHandler(controller.submitForListing)
  );

  router.post(
    '/requests/:id/accept',
    requireVerifiedStudent,
    asyncHandler(controller.accept)
  );
  router.post(
    '/requests/:id/reject',
    requireVerifiedStudent,
    asyncHandler(controller.reject)
  );
  router.post(
    '/requests/:id/cancel',
    requireVerifiedStudent,
    asyncHandler(controller.cancel)
  );
  router.post(
    '/requests/:id/confirm',
    requireVerifiedStudent,
    asyncHandler(controller.confirmHandover)
  );

  return router;
}
