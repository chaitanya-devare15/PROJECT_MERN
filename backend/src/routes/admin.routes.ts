import { Router, type RequestHandler } from 'express';
import type { AdminController } from '../controllers/admin.controller.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  validateCreateCategory,
  validateModerateListing,
  validateResolveReport,
  validateTogglePolicy,
  validateUpdateUserStatus,
} from '../validators/interaction.validator.js';

export function createAdminRouter(
  controller: AdminController,
  requireAdmin: RequestHandler
): Router {
  const router = Router();
  router.use(requireAdmin);

  router.get('/overview', asyncHandler(controller.getOverview));
  router.patch(
    '/policy',
    validateBody(validateTogglePolicy),
    asyncHandler(controller.togglePolicy)
  );
  router.get('/listings', asyncHandler(controller.listListings));
  router.post(
    '/listings/:id/moderate',
    validateBody(validateModerateListing),
    asyncHandler(controller.moderateListing)
  );
  router.get('/reports', asyncHandler(controller.listReports));
  router.post(
    '/reports/:id/resolve',
    validateBody(validateResolveReport),
    asyncHandler(controller.resolveReport)
  );
  router.get('/users', asyncHandler(controller.listUsers));
  router.post(
    '/users/:id/status',
    validateBody(validateUpdateUserStatus),
    asyncHandler(controller.updateUserStatus)
  );
  router.post(
    '/categories',
    validateBody(validateCreateCategory),
    asyncHandler(controller.addCategory)
  );
  router.patch(
    '/categories/:id/toggle',
    asyncHandler(controller.toggleCategory)
  );
  router.get('/audit-logs', asyncHandler(controller.listAuditLogs));

  return router;
}
