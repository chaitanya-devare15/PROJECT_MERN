export const LISTING_TYPES = ['Sale', 'Exchange', 'Donation'] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

export const LISTING_STATUSES = [
  'Draft',
  'Pending Moderation',
  'Active',
  'Reserved',
  'Completed',
  'Rejected',
  'Removed',
] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const LISTING_CONDITIONS = [
  'Like New',
  'Good · Clean',
  'Well Used',
] as const;
export type ListingCondition = (typeof LISTING_CONDITIONS)[number];

export const USER_ROLES = ['student', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const VERIFICATION_STATUSES = ['Pending', 'Verified', 'Suspended'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const INTERACTION_STATUSES = [
  'Requested',
  'Accepted',
  'Rejected',
  'Cancelled',
  'Completed',
] as const;
export type InteractionStatus = (typeof INTERACTION_STATUSES)[number];

export const REPORT_STATUSES = ['Open', 'Resolved', 'Dismissed'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const DEFAULT_PILOT_COLLEGE = 'NIT Trichy';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const REPORT_REASONS = [
  'Item already transferred',
  'Misleading condition',
  'Prohibited campus item',
  'External commercial spam',
  'Duplicate listing check',
  'Safety concern',
] as const;

export const HANDOVER_SPOTS = [
  'Orion Central Library steps',
  'LHC Main Foyer benches',
  'GJCH Cafeteria entrance',
  'Amber Hostel Gate',
  'Octagon Computer Center steps',
] as const;
