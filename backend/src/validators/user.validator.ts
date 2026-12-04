import type { ValidationResult } from '../middlewares/validate.middleware.js';
import type { StudentPrivacy } from '../models/types.js';
import type { FieldValidationError } from '../utils/errors.js';

export interface UpdateProfileBody {
  name?: string;
  department?: string;
  hostel?: string;
  privacy?: Partial<StudentPrivacy>;
}

export interface CollegeRequestBody {
  institutionName: string;
  email?: string;
}

export function validateUpdateProfile(body: unknown): ValidationResult<UpdateProfileBody> {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, errors: [{ field: 'body', message: 'Invalid request body.' }] };
  }
  const b = body as Record<string, unknown>;
  const errors: FieldValidationError[] = [];
  const result: UpdateProfileBody = {};

  if (b.name !== undefined) {
    if (typeof b.name !== 'string' || b.name.trim().length < 2 || b.name.trim().length > 80) {
      errors.push({ field: 'name', message: 'Display name must be 2–80 characters.' });
    } else {
      result.name = b.name.trim();
    }
  }
  if (b.department !== undefined) {
    if (
      typeof b.department !== 'string' ||
      b.department.trim().length < 2 ||
      b.department.trim().length > 80
    ) {
      errors.push({ field: 'department', message: 'Department must be 2–80 characters.' });
    } else {
      result.department = b.department.trim();
    }
  }
  if (b.hostel !== undefined) {
    if (
      typeof b.hostel !== 'string' ||
      b.hostel.trim().length < 2 ||
      b.hostel.trim().length > 80
    ) {
      errors.push({ field: 'hostel', message: 'Hostel must be 2–80 characters.' });
    } else {
      result.hostel = b.hostel.trim();
    }
  }
  if (b.privacy !== undefined) {
    if (typeof b.privacy !== 'object' || b.privacy === null) {
      errors.push({ field: 'privacy', message: 'Privacy settings must be an object.' });
    } else {
      const p = b.privacy as Record<string, unknown>;
      const privacy: Partial<StudentPrivacy> = {};
      for (const key of ['showDepartment', 'showHostel', 'allowHandoverContact'] as const) {
        if (p[key] !== undefined) {
          if (typeof p[key] !== 'boolean') {
            errors.push({ field: `privacy.${key}`, message: `${key} must be a boolean.` });
          } else {
            privacy[key] = p[key] as boolean;
          }
        }
      }
      result.privacy = privacy;
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: result };
}

export function validateCollegeRequest(body: unknown): ValidationResult<CollegeRequestBody> {
  if (typeof body !== 'object' || body === null) {
    return {
      ok: false,
      errors: [{ field: 'institutionName', message: 'Institution name is required.' }],
    };
  }
  const b = body as Record<string, unknown>;
  const errors: FieldValidationError[] = [];
  const institutionName =
    typeof b.institutionName === 'string' ? b.institutionName.trim() : '';
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : undefined;

  if (institutionName.length < 2 || institutionName.length > 120) {
    errors.push({
      field: 'institutionName',
      message: 'Institution name must be 2–120 characters.',
    });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push({ field: 'email', message: 'Email format is invalid.' });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { institutionName, ...(email ? { email } : {}) } };
}
