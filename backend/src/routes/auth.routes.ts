import { Router, type RequestHandler } from 'express';
import type { AuthController } from '../controllers/auth.controller.js';
import { createRateLimiter } from '../middlewares/security.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  validateDemoSwitch,
  validateForgotPassword,
  validateLogin,
  validateRegister,
  validateResetPassword,
  validateVerifyOtp,
} from '../validators/auth.validator.js';

export function createAuthRouter(
  controller: AuthController,
  requireAuth: RequestHandler,
  requireNotSuspended: RequestHandler,
  nodeEnv: string
): Router {
  const router = Router();

  const authRateLimit = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: nodeEnv === 'test' ? 200 : 20,
    keyPrefix: 'auth',
  });

  router.post(
    '/register',
    authRateLimit,
    validateBody(validateRegister),
    asyncHandler(controller.register)
  );
  router.post(
    '/login',
    authRateLimit,
    validateBody(validateLogin),
    asyncHandler(controller.login)
  );
  router.post('/logout', requireAuth, asyncHandler(controller.logout));
  router.post(
    '/resend-otp',
    authRateLimit,
    requireAuth,
    requireNotSuspended,
    asyncHandler(controller.resendOtp)
  );
  router.post(
    '/verify',
    authRateLimit,
    requireAuth,
    requireNotSuspended,
    validateBody(validateVerifyOtp),
    asyncHandler(controller.verify)
  );
  router.post(
    '/forgot-password',
    authRateLimit,
    validateBody(validateForgotPassword),
    asyncHandler(controller.forgotPassword)
  );
  router.post(
    '/reset-password',
    authRateLimit,
    validateBody(validateResetPassword),
    asyncHandler(controller.resetPassword)
  );

  if (nodeEnv !== 'production') {
    router.post(
      '/demo-switch',
      validateBody(validateDemoSwitch),
      asyncHandler(controller.demoSwitch)
    );
  }

  return router;
}
