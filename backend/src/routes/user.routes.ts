import { Router, type RequestHandler } from 'express';
import type { UserController } from '../controllers/user.controller.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateUpdateProfile } from '../validators/user.validator.js';

export function createUserRouter(
  controller: UserController,
  requireAuth: RequestHandler,
  requireNotSuspended: RequestHandler
): Router {
  const router = Router();

  router.get('/me', requireAuth, asyncHandler(controller.getMe));
  router.patch(
    '/me',
    requireAuth,
    requireNotSuspended,
    validateBody(validateUpdateProfile),
    asyncHandler(controller.updateMe)
  );

  return router;
}
