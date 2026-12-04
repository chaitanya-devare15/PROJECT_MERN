import crypto from 'node:crypto';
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
    private readonly config: AppConfig,
    private readonly userRepo: UserRepository,
    private readonly tokenRepo: TokenRepository,
    private readonly collegeRepo: CollegeRepository,
    private readonly notificationRepo: NotificationRepository,
    private readonly auditRepo: AuditRepository,
    private readonly deliveryAdapter: VerificationDeliveryAdapter
  ) {}

  async register(input: RegisterBody): Promise<{
    token: string;
    user: AccountProfile;
    verificationHint?: string;
  }> {
    const college = await this.collegeRepo.findActiveByName(input.college);
    if (!college) {
      throw unprocessable(
        'Selected institution is not yet supported. Submit a campus request instead.',
        'UNSUPPORTED_COLLEGE'
      );
    }

    const existing = await this.userRepo.findByEmail(input.email);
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

    let created;
    try {
      created = await this.userRepo.create({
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
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? (err as { code?: number }).code
          : undefined;
      if (code === 11000) {
        throw conflict(
          'An account with this email already exists. Please sign in or recover your password.',
          'DUPLICATE_EMAIL'
        );
      }
      throw err;
    }

    await this.tokenRepo.createToken({
      userId: created.id,
      purpose: 'verify_affiliation',
      tokenHash: sha256(otp),
      expiresAtIso,
    });

    await this.auditRepo.append({
      actorId: created.id,
      actorName: created.name,
      action: 'STUDENT_REGISTERED',
      targetType: 'auth',
      targetId: created.id,
      newState: 'Pending',
      reason: `Student registered for ${college.name}`,
    });

    const { token } = signJwt(
      { sub: created.id, role: created.role },
      this.config.jwtSecret,
      this.config.jwtExpiresInSeconds
    );

    this.deliveryAdapter.sendVerificationOtp({
      userId: created.id,
      email: created.email,
      college: college.name,
      otp,
      expiresInMinutes: 10,
    });

    return {
      token,
      user: toAccountProfile(created),
      ...(this.config.nodeEnv !== 'production' ? { verificationHint: otp } : {}),
    };
  }

  async login(input: LoginBody): Promise<{ token: string; user: AccountProfile }> {
    const user = await this.userRepo.findByEmail(input.email);
    if (!user || !verifyPassword(input.password, user.passwordHash)) {
      await this.auditRepo.append({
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

    await this.auditRepo.append({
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

  async logout(jti?: string, exp?: number): Promise<{ loggedOut: boolean }> {
    if (jti && exp) {
      await this.tokenRepo.revokeJwt(jti, new Date(exp * 1000).toISOString());
    }
    return { loggedOut: true };
  }

  async resendOtp(userId: string): Promise<{
    sent: boolean;
    expiresInSeconds: number;
    verificationHint?: string;
  }> {
    const user = await this.userRepo.findById(userId);
    if (!user) throw notFound('Account not found.');
    if (user.verificationStatus === 'Verified') {
      throw conflict('Account is already verified.', 'ALREADY_VERIFIED');
    }

    const otp = generateOtpCode();
    const expiresAtIso = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await this.tokenRepo.createToken({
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

  async verifyAffiliation(
    userId: string,
    input: VerifyOtpBody
  ): Promise<{ user: AccountProfile }> {
    const user = await this.userRepo.findById(userId);
    if (!user) throw notFound('Account not found.');
    if (user.verificationStatus === 'Verified') {
      throw conflict('Account is already verified.', 'ALREADY_VERIFIED');
    }
    if (user.verificationStatus === 'Suspended') {
      throw conflict('Suspended accounts cannot self-verify.', 'ACCOUNT_SUSPENDED');
    }

    const consumed = await this.tokenRepo.consumeValidToken(
      user.id,
      'verify_affiliation',
      sha256(input.otp)
    );
    if (!consumed) {
      await this.auditRepo.append({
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

    const updated = (await this.userRepo.updateVerificationStatus(
      user.id,
      'Verified',
      null
    ))!;

    await this.auditRepo.append({
      actorId: user.id,
      actorName: user.name,
      action: 'VERIFIED_STUDENT',
      targetType: 'user',
      targetId: user.id,
      previousState: user.verificationStatus,
      newState: 'Verified',
      reason: `Verified affiliation for ${user.college}`,
    });

    try {
      await this.notificationRepo.create({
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

  async forgotPassword(
    input: ForgotPasswordBody
  ): Promise<{ message: string; resetHint?: string }> {
    const user = await this.userRepo.findByEmail(input.email);
    if (!user) {
      return {
        message: 'If an account matches that email, a password reset token has been issued.',
      };
    }

    const resetToken = generateSecureToken();
    const expiresAtIso = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    await this.tokenRepo.createToken({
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

  async resetPassword(input: ResetPasswordBody): Promise<{ reset: boolean }> {
    const user = await this.userRepo.findByEmail(input.email);
    if (!user) {
      throw badRequest('Invalid or expired recovery token.', 'INVALID_RESET_TOKEN');
    }

    const consumed = await this.tokenRepo.consumeValidToken(
      user.id,
      'password_reset',
      sha256(input.token)
    );
    if (!consumed) {
      throw badRequest('Invalid or expired recovery token.', 'INVALID_RESET_TOKEN');
    }

    await this.userRepo.updatePasswordHash(user.id, hashPassword(input.newPassword));
    await this.auditRepo.append({
      actorId: user.id,
      actorName: user.name,
      action: 'PASSWORD_RESET',
      targetType: 'auth',
      targetId: user.id,
      reason: 'Password recovered via single-use token',
    });

    return { reset: true };
  }

  async demoSwitch(accountId: string | null): Promise<{
    token: string | null;
    user: AccountProfile | null;
  }> {
    if (this.config.nodeEnv === 'production') {
      throw notFound('Route not found.');
    }
    if (accountId === null) {
      return { token: null, user: null };
    }
    const user = await this.userRepo.findById(accountId);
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
