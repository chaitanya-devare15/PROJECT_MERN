import type { ValidationResult } from '../middlewares/validate.middleware.js';
import type { FieldValidationError } from '../utils/errors.js';

export interface RegisterBody {
  name: string;
  email: string;
  password: string;
  college: string;
  department: string;
  hostel: string;
}

export interface LoginBody {
  email: string;
  password: string;
}

export interface VerifyOtpBody {
  otp: string;
}

export interface ForgotPasswordBody {
  email: string;
}

export interface ResetPasswordBody {
  email: string;
  token: string;
  newPassword: string;
}

export interface DemoSwitchBody {
  accountId: string | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function asRecord(input: unknown): Record<string, unknown> {
  return typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
}

function str(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

export function validateRegister(body: unknown): ValidationResult<RegisterBody> {
  const b = asRecord(body);
  const errors: FieldValidationError[] = [];
  const name = str(b.name);
  const email = str(b.email).toLowerCase();
  const password = typeof b.password === 'string' ? b.password : '';
  const college = str(b.college);
  const department = str(b.department);
  const hostel = str(b.hostel);

  if (name.length < 2 || name.length > 80) {
    errors.push({ field: 'name', message: 'Full name must be between 2 and 80 characters.' });
  }
  if (!EMAIL_RE.test(email) || email.length > 120) {
    errors.push({ field: 'email', message: 'Valid institutional email is required.' });
  }
  if (password.length < 8 || password.length > 128) {
    errors.push({ field: 'password', message: 'Password must be between 8 and 128 characters.' });
  }
  if (!college || college.length > 100) {
    errors.push({ field: 'college', message: 'Institution selection is required.' });
  }
  if (department.length < 2 || department.length > 80) {
    errors.push({ field: 'department', message: 'Department must be between 2 and 80 characters.' });
  }
  if (hostel.length < 2 || hostel.length > 80) {
    errors.push({ field: 'hostel', message: 'Hostel or residence must be between 2 and 80 characters.' });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { name, email, password, college, department, hostel } };
}

export function validateLogin(body: unknown): ValidationResult<LoginBody> {
  const b = asRecord(body);
  const errors: FieldValidationError[] = [];
  const email = str(b.email).toLowerCase();
  const password = typeof b.password === 'string' ? b.password : '';

  if (!EMAIL_RE.test(email)) {
    errors.push({ field: 'email', message: 'Valid email is required.' });
  }
  if (!password) {
    errors.push({ field: 'password', message: 'Password is required.' });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { email, password } };
}

export function validateVerifyOtp(body: unknown): ValidationResult<VerifyOtpBody> {
  const b = asRecord(body);
  const otp = str(b.otp);
  if (!/^\d{6}$/.test(otp)) {
    return {
      ok: false,
      errors: [{ field: 'otp', message: 'Verification OTP must be a 6-digit code.' }],
    };
  }
  return { ok: true, value: { otp } };
}

export function validateForgotPassword(body: unknown): ValidationResult<ForgotPasswordBody> {
  const b = asRecord(body);
  const email = str(b.email).toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return { ok: false, errors: [{ field: 'email', message: 'Valid email is required.' }] };
  }
  return { ok: true, value: { email } };
}

export function validateResetPassword(body: unknown): ValidationResult<ResetPasswordBody> {
  const b = asRecord(body);
  const errors: FieldValidationError[] = [];
  const email = str(b.email).toLowerCase();
  const token = str(b.token);
  const newPassword = typeof b.newPassword === 'string' ? b.newPassword : '';

  if (!EMAIL_RE.test(email)) {
    errors.push({ field: 'email', message: 'Valid email is required.' });
  }
  if (token.length < 16) {
    errors.push({ field: 'token', message: 'Valid recovery token is required.' });
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    errors.push({
      field: 'newPassword',
      message: 'New password must be between 8 and 128 characters.',
    });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { email, token, newPassword } };
}

export function validateDemoSwitch(body: unknown): ValidationResult<DemoSwitchBody> {
  const b = asRecord(body);
  if (b.accountId === null) {
    return { ok: true, value: { accountId: null } };
  }
  const accountId = str(b.accountId);
  if (!accountId) {
    return {
      ok: false,
      errors: [{ field: 'accountId', message: 'accountId must be a user ID or null.' }],
    };
  }
  return { ok: true, value: { accountId } };
}
