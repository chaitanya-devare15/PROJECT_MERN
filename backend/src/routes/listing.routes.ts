import { Router, type RequestHandler } from 'express';
import type { ListingController } from '../controllers/listing.controller.js';
import { validateBody, validateQuery } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  validateListingBody,
  validateListListingsQuery,
} from '../validators/listing.validator.js';

export function createListingRouter(
  controller: ListingController,
  optionalAuth: RequestHandler,
  requireVerifiedStudent: RequestHandler
): Router {
  const router = Router();

  router.get(
    '/',
    optionalAuth,
    validateQuery(validateListListingsQuery),
    asyncHandler(controller.list)
  );
  router.get('/:id', optionalAuth, asyncHandler(controller.getById));
  router.post(
    '/',
    requireVerifiedStudent,
    validateBody(validateListingBody),
    asyncHandler(controller.create)
  );
  router.patch(
    '/:id',
    requireVerifiedStudent,
    validateBody(validateListingBody),
    asyncHandler(controller.update)
  );
  router.post(
    '/:id/publish',
    requireVerifiedStudent,
    asyncHandler(controller.publishDraft)
  );
  router.delete('/:id', requireVerifiedStudent, asyncHandler(controller.remove));

  return router;
}
