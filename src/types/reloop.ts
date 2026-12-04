export type ListingType = 'Sale' | 'Exchange' | 'Donation';

export type ListingStatus =
  | 'Draft'
  | 'Pending Moderation'
  | 'Active'
  | 'Reserved'
  | 'Completed'
  | 'Rejected'
  | 'Removed';

export type VerificationStatus = 'Guest' | 'Pending' | 'Verified' | 'Suspended';
export type UserRole = 'student' | 'admin';

export type TabRoute = 'explore' | 'post' | 'activity' | 'profile' | 'admin';

export interface CategoryItem {
  id: string;
  name: string;
  active: boolean;
}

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

export interface Listing {
  id: string;
  code: string;
  title: string;
  category: string;
  postedAgo: string;
  createdAt: number;
  updatedAt?: string;
  type: ListingType;
  status: ListingStatus;
  priceInr?: number;
  exchangeFor: string;
  condition: 'Like New' | 'Good · Clean' | 'Well Used';
  campusScope: string;
  notes: string;
  imageUrl: string;
  imageAlt: string;
  ownerId: string;
  owner?: AccountProfile;
  handoverSpot: string;
  handoverGuidance: string;
  moderationReason?: string;
}

export interface CollegeItem {
  id: string;
  name: string;
  emailDomain: string;
  active: boolean;
}

export type InteractionStatus =
  | 'Requested'
  | 'Accepted'
  | 'Rejected'
  | 'Cancelled'
  | 'Completed';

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
}

export interface CompletionRecord {
  id: string;
  listingId: string;
  listingCode: string;
  listingType: ListingType;
  category: string;
  ownerId: string;
  recipientId: string;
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

export type ReportStatus = 'Open' | 'Resolved' | 'Dismissed';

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
  targetType: 'listing' | 'user' | 'report' | 'category' | 'policy';
  targetId: string;
  previousState?: string;
  newState?: string;
  reason: string;
  timestamp: string;
}
