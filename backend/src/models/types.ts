import type {
  InteractionStatus,
  ListingCondition,
  ListingStatus,
  ListingType,
  ReportStatus,
  UserRole,
  VerificationStatus,
} from '../constants/domain.js';

export interface StudentPrivacy {
  showDepartment: boolean;
  showHostel: boolean;
  allowHandoverContact: boolean;
}

export interface AccountProfile {
  id: string;
  name: string;
  email: string;
  college: string;
  department: string;
  hostel: string;
  swapsCount: number;
  role: UserRole;
  verificationStatus: VerificationStatus;
  suspensionReason?: string;
  avatarUrl?: string;
  initials: string;
  privacy: StudentPrivacy;
}

export interface UserEntity extends AccountProfile {
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicOwnerProfile {
  id: string;
  name: string;
  college: string;
  department: string;
  hostel: string;
  swapsCount: number;
  role: UserRole;
  verificationStatus: VerificationStatus;
  avatarUrl?: string;
  initials: string;
  privacy: StudentPrivacy;
}

export interface CategoryItem {
  id: string;
  name: string;
  active: boolean;
}

export interface CollegeItem {
  id: string;
  name: string;
  emailDomain: string;
  active: boolean;
}

export interface Listing {
  id: string;
  code: string;
  title: string;
  category: string;
  postedAgo: string;
  createdAt: number;
  updatedAt: string;
  type: ListingType;
  status: ListingStatus;
  priceInr?: number;
  exchangeFor: string;
  condition: ListingCondition;
  campusScope: string;
  notes: string;
  imageUrl: string;
  imageAlt: string;
  ownerId: string;
  handoverSpot: string;
  handoverGuidance: string;
  moderationReason?: string;
}

export interface ListingWithOwner extends Listing {
  owner: PublicOwnerProfile;
}

export interface InteractionRequest {
  id: string;
  listingId: string;
  listingCode: string;
  listingTitle: string;
  listingType: ListingType;
  listingImage: string;
  ownerId: string;
  proposerId: string;
  offeredItem: string;
  message: string;
  proposedTime: string;
  handoverSpot: string;
  status: InteractionStatus;
  ownerConfirmed: boolean;
  proposerConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InteractionRequestWithPeer extends InteractionRequest {
  peer: PublicOwnerProfile;
}

export interface CompletionRecord {
  id: string;
  listingId: string;
  listingCode: string;
  listingType: ListingType;
  category: string;
  ownerId: string;
  recipientId: string;
  excludedFromKpis: boolean;
  completedAt: string;
  monthKey: string;
}

export interface InAppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  listingId?: string;
  createdAt: string;
  read: boolean;
}

export interface ModerationReport {
  id: string;
  listingId: string;
  listingCode: string;
  listingTitle: string;
  reporterId: string;
  reason: string;
  details: string;
  status: ReportStatus;
  resolutionNote?: string;
  resolvedBy?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: 'listing' | 'user' | 'report' | 'category' | 'policy' | 'auth';
  targetId: string;
  previousState?: string;
  newState?: string;
  reason: string;
  timestamp: string;
}
