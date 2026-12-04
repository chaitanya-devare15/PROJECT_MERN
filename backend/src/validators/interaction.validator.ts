import type { ValidationResult } from '../middlewares/validate.middleware.js';
import type { FieldValidationError } from '../utils/errors.js';

export interface CreateRequestBody {
  offeredItem: string;
  message: string;
  proposedTime: string;
  handoverSpot: string;
}

export interface CreateReportBody {
  listingId: string;
  reason: string;
  details: string;
}

export interface ModerateListingBody {
  decision: 'Active' | 'Rejected' | 'Removed';
  reason: string;
}

export interface ResolveReportBody {
  status: 'Resolved' | 'Dismissed';
  note: string;
}

export interface UpdateUserStatusBody {
  status: 'Verified' | 'Suspended';
  reason: string;
}

export interface TogglePolicyBody {
  preModerationEnabled: boolean;
}

export interface CreateCategoryBody {
  name: string;
}

function asRecord(input: unknown): Record<string, unknown> {
  return typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
}

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

export function validateCreateRequest(body: unknown): ValidationResult<CreateRequestBody> {
  const b = asRecord(body);
  const errors: FieldValidationError[] = [];
  const offeredItem = str(b.offeredItem);
  const message = str(b.message);
  const proposedTime = str(b.proposedTime);
  const handoverSpot = str(b.handoverSpot);

  if (offeredItem.length < 2 || offeredItem.length > 200) {
    errors.push({
      field: 'offeredItem',
      message: 'Offered item or interest summary must be 2–200 characters.',
    });
  }
  if (message.length > 500) {
    errors.push({ field: 'message', message: 'Message cannot exceed 500 characters.' });
  }
  if (proposedTime.length < 2 || proposedTime.length > 80) {
    errors.push({
      field: 'proposedTime',
      message: 'Proposed handover time must be 2–80 characters.',
    });
  }
  if (handoverSpot.length < 2 || handoverSpot.length > 120) {
    errors.push({
      field: 'handoverSpot',
      message: 'Handover spot must be 2–120 characters.',
    });
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { offeredItem, message, proposedTime, handoverSpot },
  };
}

export function validateCreateReport(body: unknown): ValidationResult<CreateReportBody> {
  const b = asRecord(body);
  const errors: FieldValidationError[] = [];
  const listingId = str(b.listingId);
  const reason = str(b.reason);
  const details = str(b.details);

  if (!listingId) {
    errors.push({ field: 'listingId', message: 'Listing ID is required.' });
  }
  if (reason.length < 3 || reason.length > 120) {
    errors.push({ field: 'reason', message: 'Report reason must be 3–120 characters.' });
  }
  if (details.length > 500) {
    errors.push({ field: 'details', message: 'Details cannot exceed 500 characters.' });
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { listingId, reason, details } };
}

export function validateModerateListing(
  body: unknown
): ValidationResult<ModerateListingBody> {
  const b = asRecord(body);
  const errors: FieldValidationError[] = [];
  const decision = str(b.decision);
  const reason = str(b.reason);

  if (!['Active', 'Rejected', 'Removed'].includes(decision)) {
    errors.push({
      field: 'decision',
      message: 'Decision must be Active, Rejected, or Removed.',
    });
  }
  if (reason.length < 3 || reason.length > 300) {
    errors.push({
      field: 'reason',
      message: 'Moderation reason is required (3–300 characters).',
    });
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { decision: decision as ModerateListingBody['decision'], reason },
  };
}

export function validateResolveReport(body: unknown): ValidationResult<ResolveReportBody> {
  const b = asRecord(body);
  const errors: FieldValidationError[] = [];
  const status = str(b.status);
  const note = str(b.note);

  if (!['Resolved', 'Dismissed'].includes(status)) {
    errors.push({ field: 'status', message: 'Status must be Resolved or Dismissed.' });
  }
  if (note.length < 3 || note.length > 300) {
    errors.push({
      field: 'note',
      message: 'Resolution note is required (3–300 characters).',
    });
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { status: status as ResolveReportBody['status'], note },
  };
}

export function validateUpdateUserStatus(
  body: unknown
): ValidationResult<UpdateUserStatusBody> {
  const b = asRecord(body);
  const errors: FieldValidationError[] = [];
  const status = str(b.status);
  const reason = str(b.reason);

  if (!['Verified', 'Suspended'].includes(status)) {
    errors.push({ field: 'status', message: 'Status must be Verified or Suspended.' });
  }
  if (reason.length < 3 || reason.length > 300) {
    errors.push({
      field: 'reason',
      message: 'Reason for user status change is required (3–300 characters).',
    });
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { status: status as UpdateUserStatusBody['status'], reason },
  };
}

export function validateTogglePolicy(body: unknown): ValidationResult<TogglePolicyBody> {
  const b = asRecord(body);
  if (typeof b.preModerationEnabled !== 'boolean') {
    return {
      ok: false,
      errors: [
        {
          field: 'preModerationEnabled',
          message: 'preModerationEnabled must be a boolean.',
        },
      ],
    };
  }
  return { ok: true, value: { preModerationEnabled: b.preModerationEnabled } };
}

export function validateCreateCategory(body: unknown): ValidationResult<CreateCategoryBody> {
  const b = asRecord(body);
  const name = str(b.name);
  if (name.length < 2 || name.length > 60) {
    return {
      ok: false,
      errors: [{ field: 'name', message: 'Category name must be 2–60 characters.' }],
    };
  }
  return { ok: true, value: { name } };
}
