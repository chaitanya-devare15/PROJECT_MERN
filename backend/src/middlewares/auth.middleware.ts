import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { AppConfig } from '../config/env.js';
import type { TokenRepository } from '../repositories/token.repository.js';
import { toAccountProfile, type UserRepository } from '../repositories/user.repository.js';
import { verifyJwt } from '../utils/crypto.js';
import { forbidden, unauthorized } from '../utils/errors.js';

export function createAuthMiddlewares(
  config: AppConfig,
  userRepo: UserRepository,
  tokenRepo: TokenRepository
) {
  const resolveToken = async (req: Request): Promise<void> => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!token) return;

    const payload = verifyJwt(token, config.jwtSecret);
    if (!payload) {
      throw unauthorized('Invalid or expired session token.');
    }
    if (await tokenRepo.isJwtRevoked(payload.jti)) {
      throw unauthorized('Session has been logged out.');
    }

    const user = await userRepo.findById(payload.sub);
    if (!user) {
      throw unauthorized('Account no longer exists.');
    }

    req.user = toAccountProfile(user);
    req.tokenJti = payload.jti;
    req.tokenExp = payload.exp;
  };

  const optionalAuth: RequestHandler = async (
    req: Request,
    _res: Response,
    next: NextFunction
  ) => {
    try {
      await resolveToken(req);
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireAuth: RequestHandler = async (
    req: Request,
    _res: Response,
    next: NextFunction
  ) => {
    try {
      await resolveToken(req);
      if (!req.user) {
        throw unauthorized('Authentication required.');
      }
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireNotSuspended: RequestHandler = async (
    req: Request,
    _res: Response,
    next: NextFunction
  ) => {
    try {
      if (!req.user) await resolveToken(req);
      if (!req.user) {
        throw unauthorized('Authentication required.');
      }
      if (req.user.verificationStatus === 'Suspended') {
        throw forbidden(
          `Account suspended${req.user.suspensionReason ? `: ${req.user.suspensionReason}` : ''}.`,
          'ACCOUNT_SUSPENDED'
        );
      }
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireVerifiedStudent: RequestHandler = async (
    req: Request,
    _res: Response,
    next: NextFunction
  ) => {
    try {
      if (!req.user) await resolveToken(req);
      if (!req.user) {
        throw unauthorized('Authentication required.');
      }
      if (req.user.verificationStatus === 'Suspended') {
        throw forbidden(
          `Account suspended${req.user.suspensionReason ? `: ${req.user.suspensionReason}` : ''}.`,
          'ACCOUNT_SUSPENDED'
        );
      }
      if (req.user.verificationStatus !== 'Verified') {
        throw forbidden(
          'College affiliation verification is required before performing this action.',
          'VERIFICATION_REQUIRED'
        );
      }
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireAdmin: RequestHandler = async (
    req: Request,
    _res: Response,
    next: NextFunction
  ) => {
    try {
      if (!req.user) await resolveToken(req);
      if (!req.user) {
        throw unauthorized('Authentication required.');
      }
      if (req.user.verificationStatus === 'Suspended') {
        throw forbidden('Account is suspended.', 'ACCOUNT_SUSPENDED');
      }
      if (req.user.role !== 'admin') {
        throw forbidden('Admin role required.', 'FORBIDDEN');
      }
      next();
    } catch (err) {
      next(err);
    }
  };

  return {
    optionalAuth,
    requireAuth,
    requireNotSuspended,
    requireVerifiedStudent,
    requireAdmin,
  };
}
