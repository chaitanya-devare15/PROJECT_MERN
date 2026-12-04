import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { withTransaction } from '../config/database.js';
import type { AppConfig } from '../config/env.js';
import { logger } from '../config/logger.js';
import type { VerificationDeliveryAdapter } from '../integrations/notificationDelivery.js';
import type { AccountProfile } from '../models/types.js';
import type { AuditRepository } from '../repositories/audit.repository.js';
import type { CollegeRepository } from '../repositories/college.repository.js';
import type { NotificationRepository } from '../repositories/notification.repository.js';
import type { TokenRepository } from '../repositories/token.repository.js';
import { toAccountProfile, type UserRepository } from '../repositories/user.repository.js';
import {
  generateOtpCode,
  generateSecureToken,
  hashPassword,
  sha256,
  signJwt,
  verifyPassword,
} from '../utils/crypto.js';
import {
  badRequest,
  conflict,
  notFound,
  unauthorized,
  unprocessable,
} from '../utils/errors.js';
import { deriveInitials } from '../utils/time.js';
import type {
  ForgotPasswordBody,
  LoginBody,
  RegisterBody,
  ResetPasswordBody,
  VerifyOtpBody,
} from '../validators/auth.validator.js';

export class AuthService {
  constructor(
    private readonly db: DatabaseSync,
    private readonly config: AppConfig,
    private readonly userRepo: UserRepository,
    private readonly tokenRepo: TokenRepository,
    private readonly collegeRepo: CollegeRepository,
    private readonly notificationRepo: NotificationRepository,
    private readonly auditRepo: AuditRepository,
    private readonly deliveryAdapter: VerificationDeliveryAdapter
  ) {}

  register(input: RegisterBody): {
    token: string;
    user: AccountProfile;
    verificationHint?: string;
  } {
    const college = this.collegeRepo.findActiveByName(input.college);
    if (!college) {
      throw unprocessable(
        'Selected institution is not yet supported. Submit a campus request instead.',
        'UNSUPPORTED_COLLEGE'
      );
    }

    const existing = this.userRepo.findByEmail(input.email);
    if (existing) {
      throw conflict(
        'An account with this email already exists. Please sign in or recover your password.',
        'DUPLICATE_EMAIL'
      );
    }

    const otp = generateOtpCode();
    const userId = `user-reg-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    const passwordHash = hashPassword(input.password);
    const initials = deriveInitials(input.name);
    const expiresAtIso = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const user = withTransaction(this.db, () => {
      const created = this.userRepo.create({
        id: userId,
        name: input.name,
        email: input.email,
        passwordHash,
        college: college.name,
        department: input.department,
        hostel: input.hostel,
        role: 'student',
        verificationStatus: 'Pending',
        initials,
      });

      this.tokenRepo.createToken({
        userId: created.id,
        purpose: 'verify_affiliation',
        tokenHash: sha256(otp),
        expiresAtIso,
      });

      this.auditRepo.append({
        actorId: created.id,
        actorName: created.name,
        action: 'STUDENT_REGISTERED',
        targetType: 'auth',
        targetId: created.id,
        newState: 'Pending',
        reason: `Student registered for ${college.name}`,
      });

      return created;
    });

    const { token } = signJwt(
      { sub: user.id, role: user.role },
      this.config.jwtSecret,
      this.config.jwtExpiresInSeconds
    );

    this.deliveryAdapter.sendVerificationOtp({
      userId: user.id,
      email: user.email,
      college: college.name,
      otp,
      expiresInMinutes: 10,
    });

    return {
      token,
      user: toAccountProfile(user),
      ...(this.config.nodeEnv !== 'production' ? { verificationHint: otp } : {}),
    };
  }

  login(input: LoginBody): { token: string; user: AccountProfile } {
    const user = this.userRepo.findByEmail(input.email);
    if (!user || !verifyPassword(input.password, user.passwordHash)) {
      this.auditRepo.append({
        actorId: user?.id || 'anonymous',
        actorName: user?.name || 'Anonymous',
        action: 'LOGIN_FAILED',
        targetType: 'auth',
        targetId: input.email,
        reason: 'Invalid credentials',
      });
      throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const { token } = signJwt(
      { sub: user.id, role: user.role },
      this.config.jwtSecret,
      this.config.jwtExpiresInSeconds
    );

    this.auditRepo.append({
      actorId: user.id,
      actorName: user.name,
      action: 'LOGIN_SUCCESS',
      targetType: 'auth',
      targetId: user.id,
      newState: user.verificationStatus,
      reason: 'User authenticated via password',
    });

    return {
      token,
      user: toAccountProfile(user),
    };
  }

  logout(jti?: string, exp?: number): { loggedOut: boolean } {
    if (jti && exp) {
      this.tokenRepo.revokeJwt(jti, new Date(exp * 1000).toISOString());
    }
    return { loggedOut: true };
  }

  resendOtp(userId: string): {
    sent: boolean;
    expiresInSeconds: number;
    verificationHint?: string;
  } {
    const user = this.userRepo.findById(userId);
    if (!user) throw notFound('Account not found.');
    if (user.verificationStatus === 'Verified') {
      throw conflict('Account is already verified.', 'ALREADY_VERIFIED');
    }

    const otp = generateOtpCode();
    const expiresAtIso = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    this.tokenRepo.createToken({
      userId: user.id,
      purpose: 'verify_affiliation',
      tokenHash: sha256(otp),
      expiresAtIso,
    });

    this.deliveryAdapter.sendVerificationOtp({
      userId: user.id,
      email: user.email,
      college: user.college,
      otp,
      expiresInMinutes: 10,
    });

    return {
      sent: true,
      expiresInSeconds: 600,
      ...(this.config.nodeEnv !== 'production' ? { verificationHint: otp } : {}),
    };
  }

  verifyAffiliation(userId: string, input: VerifyOtpBody): { user: AccountProfile } {
    const user = this.userRepo.findById(userId);
    if (!user) throw notFound('Account not found.');
    if (user.verificationStatus === 'Verified') {
      throw conflict('Account is already verified.', 'ALREADY_VERIFIED');
    }
    if (user.verificationStatus === 'Suspended') {
      throw conflict('Suspended accounts cannot self-verify.', 'ACCOUNT_SUSPENDED');
    }

    const updated = withTransaction(this.db, () => {
      const consumed = this.tokenRepo.consumeValidToken(
        user.id,
        'verify_affiliation',
        sha256(input.otp)
      );
      if (!consumed) {
        this.auditRepo.append({
          actorId: user.id,
          actorName: user.name,
          action: 'VERIFICATION_FAILED',
          targetType: 'user',
          targetId: user.id,
          reason: 'Invalid, expired, or reused verification OTP',
        });
        throw badRequest(
          'Invalid, expired, or already used verification code.',
          'INVALID_OTP'
        );
      }

      const nextUser = this.userRepo.updateVerificationStatus(user.id, 'Verified', null)!;
      this.auditRepo.append({
        actorId: user.id,
        actorName: user.name,
        action: 'VERIFIED_STUDENT',
        targetType: 'user',
        targetId: user.id,
        previousState: user.verificationStatus,
        newState: 'Verified',
        reason: `Verified affiliation for ${user.college}`,
      });
      return nextUser;
    });

    // Notification failure must not roll back verification (FR-NOTIF-03)
    try {
      this.notificationRepo.create({
        userId: updated.id,
        title: 'College affiliation verified',
        body: 'Your student account is now verified for Sale, Exchange, and Donation participation.',
      });
    } catch (err) {
      logger.error('Failed to create verification notification', {
        userId: updated.id,
        error: err instanceof Error ? err.message : String(err),
      });
    }

    return { user: toAccountProfile(updated) };
  }

  forgotPassword(input: ForgotPasswordBody): { message: string; resetHint?: string } {
    const user = this.userRepo.findByEmail(input.email);
    if (!user) {
      return {
        message: 'If an account matches that email, a password reset token has been issued.',
      };
    }

    const resetToken = generateSecureToken();
    const expiresAtIso = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    this.tokenRepo.createToken({
      userId: user.id,
      purpose: 'password_reset',
      tokenHash: sha256(resetToken),
      expiresAtIso,
    });

    this.deliveryAdapter.sendPasswordReset({
      userId: user.id,
      email: user.email,
      resetToken,
      expiresInMinutes: 15,
    });

    return {
      message: 'If an account matches that email, a password reset token has been issued.',
      ...(this.config.nodeEnv !== 'production' ? { resetHint: resetToken } : {}),
    };
  }

  resetPassword(input: ResetPasswordBody): { reset: boolean } {
    const user = this.userRepo.findByEmail(input.email);
    if (!user) {
      throw badRequest('Invalid or expired recovery token.', 'INVALID_RESET_TOKEN');
    }

    withTransaction(this.db, () => {
      const consumed = this.tokenRepo.consumeValidToken(
        user.id,
        'password_reset',
        sha256(input.token)
      );
      if (!consumed) {
        throw badRequest('Invalid or expired recovery token.', 'INVALID_RESET_TOKEN');
      }
      this.userRepo.updatePasswordHash(user.id, hashPassword(input.newPassword));
      this.auditRepo.append({
        actorId: user.id,
        actorName: user.name,
        action: 'PASSWORD_RESET',
        targetType: 'auth',
        targetId: user.id,
        reason: 'Password recovered via single-use token',
      });
    });

    return { reset: true };
  }

  demoSwitch(accountId: string | null): {
    token: string | null;
    user: AccountProfile | null;
  } {
    if (this.config.nodeEnv === 'production') {
      throw notFound('Route not found.');
    }
    if (accountId === null) {
      return { token: null, user: null };
    }
    const user = this.userRepo.findById(accountId);
    if (!user) {
      throw notFound('Demo account not found.');
    }
    const { token } = signJwt(
      { sub: user.id, role: user.role },
      this.config.jwtSecret,
      this.config.jwtExpiresInSeconds
    );
    return { token, user: toAccountProfile(user) };
  }
}
