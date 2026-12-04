import { logger } from '../config/logger.js';

export interface VerificationDeliveryAdapter {
  sendVerificationOtp(input: {
    userId: string;
    email: string;
    college: string;
    otp: string;
    expiresInMinutes: number;
  }): void;

  sendPasswordReset(input: {
    userId: string;
    email: string;
    resetToken: string;
    expiresInMinutes: number;
  }): void;
}

/**
 * Local/dev delivery adapter. Replace with an institutional email/OTP provider
 * (PRD Section 16) once vendor credentials are provisioned.
 * Never logs raw OTPs or recovery tokens.
 */
export class LogVerificationDeliveryAdapter implements VerificationDeliveryAdapter {
  sendVerificationOtp(input: {
    userId: string;
    email: string;
    college: string;
    otp: string;
    expiresInMinutes: number;
  }): void {
    logger.info('Dispatched student affiliation verification OTP', {
      userId: input.userId,
      college: input.college,
      channel: 'local-dev-adapter',
      expiresInMinutes: input.expiresInMinutes,
    });
  }

  sendPasswordReset(input: {
    userId: string;
    email: string;
    resetToken: string;
    expiresInMinutes: number;
  }): void {
    logger.info('Dispatched password recovery token', {
      userId: input.userId,
      channel: 'local-dev-adapter',
      expiresInMinutes: input.expiresInMinutes,
    });
  }
}
