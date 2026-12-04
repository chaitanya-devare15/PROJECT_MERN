import mongoose, { Schema, type Connection, type Model } from 'mongoose';
import {
  INTERACTION_STATUSES,
  LISTING_CONDITIONS,
  LISTING_STATUSES,
  LISTING_TYPES,
  REPORT_STATUSES,
  USER_ROLES,
  VERIFICATION_STATUSES,
} from '../constants/domain.js';

export interface CollegeDoc {
  _id: string;
  name: string;
  emailDomain: string;
  active: boolean;
  createdAt: string;
}

export interface CollegeRequestDoc {
  _id: string;
  institutionName: string;
  requesterEmail: string | null;
  status: string;
  createdAt: string;
}

export interface UserDoc {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  college: string;
  department: string;
  hostel: string;
  swapsCount: number;
  role: 'student' | 'admin';
  verificationStatus: 'Pending' | 'Verified' | 'Suspended';
  suspensionReason: string | null;
  avatarUrl: string | null;
  initials: string;
  showDepartment: boolean;
  showHostel: boolean;
  allowHandoverContact: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationTokenDoc {
  _id: string;
  userId: string;
  purpose: 'verify_affiliation' | 'password_reset';
  tokenHash: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface RevokedTokenDoc {
  _id: string;
  expiresAt: string;
}

export interface CategoryDoc {
  _id: string;
  name: string;
  active: boolean;
  createdAt: string;
}

export interface AppPolicyDoc {
  _id: string;
  value: string;
  updatedAt: string;
}

export interface ListingDoc {
  _id: string;
  code: string;
  title: string;
  category: string;
  type: 'Sale' | 'Exchange' | 'Donation';
  status:
    | 'Draft'
    | 'Pending Moderation'
    | 'Active'
    | 'Reserved'
    | 'Completed'
    | 'Rejected'
    | 'Removed';
  priceInr: number | null;
  exchangeFor: string;
  condition: 'Like New' | 'Good · Clean' | 'Well Used';
  campusScope: string;
  notes: string;
  imageUrl: string;
  imageAlt: string;
  ownerId: string;
  handoverSpot: string;
  handoverGuidance: string;
  moderationReason: string | null;
  createdAtMs: number;
  updatedAt: string;
}

export interface SavedListingDoc {
  _id: string;
  userId: string;
  listingId: string;
  createdAt: string;
}

export interface InteractionRequestDoc {
  _id: string;
  listingId: string;
  listingCode: string;
  listingTitle: string;
  listingType: 'Sale' | 'Exchange' | 'Donation';
  listingImage: string;
  ownerId: string;
  proposerId: string;
  offeredItem: string;
  message: string;
  proposedTime: string;
  handoverSpot: string;
  status: 'Requested' | 'Accepted' | 'Rejected' | 'Cancelled' | 'Completed';
  ownerConfirmed: boolean;
  proposerConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CompletionRecordDoc {
  _id: string;
  listingId: string;
  listingCode: string;
  listingType: 'Sale' | 'Exchange' | 'Donation';
  category: string;
  ownerId: string;
  recipientId: string;
  excludedFromKpis: boolean;
  completedAt: string;
  monthKey: string;
}

export interface NotificationDoc {
  _id: string;
  userId: string;
  title: string;
  body: string;
  listingId: string | null;
  read: boolean;
  createdAt: string;
}

export interface ReportDoc {
  _id: string;
  listingId: string;
  listingCode: string;
  listingTitle: string;
  reporterId: string;
  reason: string;
  details: string;
  status: 'Open' | 'Resolved' | 'Dismissed';
  resolutionNote: string | null;
  resolvedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogDoc {
  _id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: 'listing' | 'user' | 'report' | 'category' | 'policy' | 'auth';
  targetId: string;
  previousState: string | null;
  newState: string | null;
  reason: string;
  timestamp: string;
  createdAtMs: number;
}

export interface DbModels {
  College: Model<CollegeDoc>;
  CollegeRequest: Model<CollegeRequestDoc>;
  User: Model<UserDoc>;
  VerificationToken: Model<VerificationTokenDoc>;
  RevokedToken: Model<RevokedTokenDoc>;
  Category: Model<CategoryDoc>;
  AppPolicy: Model<AppPolicyDoc>;
  Listing: Model<ListingDoc>;
  SavedListing: Model<SavedListingDoc>;
  InteractionRequest: Model<InteractionRequestDoc>;
  CompletionRecord: Model<CompletionRecordDoc>;
  Notification: Model<NotificationDoc>;
  Report: Model<ReportDoc>;
  AuditLog: Model<AuditLogDoc>;
}

const collegeSchema = new Schema<CollegeDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, unique: true },
    emailDomain: { type: String, required: true },
    active: { type: Boolean, required: true, default: true },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const collegeRequestSchema = new Schema<CollegeRequestDoc>(
  {
    _id: { type: String, required: true },
    institutionName: { type: String, required: true },
    requesterEmail: { type: String, default: null },
    status: { type: String, required: true, default: 'Pending' },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const userSchema = new Schema<UserDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    college: { type: String, required: true },
    department: { type: String, required: true },
    hostel: { type: String, required: true },
    swapsCount: { type: Number, required: true, default: 0 },
    role: { type: String, required: true, enum: USER_ROLES },
    verificationStatus: { type: String, required: true, enum: VERIFICATION_STATUSES },
    suspensionReason: { type: String, default: null },
    avatarUrl: { type: String, default: null },
    initials: { type: String, required: true },
    showDepartment: { type: Boolean, required: true, default: true },
    showHostel: { type: Boolean, required: true, default: true },
    allowHandoverContact: { type: Boolean, required: true, default: true },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);
userSchema.index({ college: 1, role: 1 });

const verificationTokenSchema = new Schema<VerificationTokenDoc>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true },
    purpose: { type: String, required: true, enum: ['verify_affiliation', 'password_reset'] },
    tokenHash: { type: String, required: true },
    expiresAt: { type: String, required: true },
    usedAt: { type: String, default: null },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);
verificationTokenSchema.index({ userId: 1, purpose: 1 });

const revokedTokenSchema = new Schema<RevokedTokenDoc>(
  {
    _id: { type: String, required: true },
    expiresAt: { type: String, required: true },
  },
  { versionKey: false }
);

const categorySchema = new Schema<CategoryDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, unique: true },
    active: { type: Boolean, required: true, default: true },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const appPolicySchema = new Schema<AppPolicyDoc>(
  {
    _id: { type: String, required: true },
    value: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);

const listingSchema = new Schema<ListingDoc>(
  {
    _id: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    category: { type: String, required: true },
    type: { type: String, required: true, enum: LISTING_TYPES },
    status: { type: String, required: true, enum: LISTING_STATUSES },
    priceInr: { type: Number, default: null },
    exchangeFor: { type: String, required: true },
    condition: { type: String, required: true, enum: LISTING_CONDITIONS },
    campusScope: { type: String, required: true },
    notes: { type: String, required: true },
    imageUrl: { type: String, required: true },
    imageAlt: { type: String, required: true },
    ownerId: { type: String, required: true },
    handoverSpot: { type: String, required: true },
    handoverGuidance: { type: String, required: true },
    moderationReason: { type: String, default: null },
    createdAtMs: { type: Number, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);
listingSchema.index({ campusScope: 1, status: 1, createdAtMs: -1 });
listingSchema.index({ ownerId: 1, status: 1 });

const savedListingSchema = new Schema<SavedListingDoc>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true },
    listingId: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);
savedListingSchema.index({ userId: 1, listingId: 1 }, { unique: true });

const interactionRequestSchema = new Schema<InteractionRequestDoc>(
  {
    _id: { type: String, required: true },
    listingId: { type: String, required: true },
    listingCode: { type: String, required: true },
    listingTitle: { type: String, required: true },
    listingType: { type: String, required: true, enum: LISTING_TYPES },
    listingImage: { type: String, required: true },
    ownerId: { type: String, required: true },
    proposerId: { type: String, required: true },
    offeredItem: { type: String, required: true },
    message: { type: String, required: true },
    proposedTime: { type: String, required: true },
    handoverSpot: { type: String, required: true },
    status: { type: String, required: true, enum: INTERACTION_STATUSES },
    ownerConfirmed: { type: Boolean, required: true, default: false },
    proposerConfirmed: { type: Boolean, required: true, default: false },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);
interactionRequestSchema.index({ listingId: 1, status: 1 });
interactionRequestSchema.index({ ownerId: 1, proposerId: 1 });

const completionRecordSchema = new Schema<CompletionRecordDoc>(
  {
    _id: { type: String, required: true },
    listingId: { type: String, required: true, unique: true },
    listingCode: { type: String, required: true },
    listingType: { type: String, required: true, enum: LISTING_TYPES },
    category: { type: String, required: true },
    ownerId: { type: String, required: true },
    recipientId: { type: String, required: true },
    excludedFromKpis: { type: Boolean, required: true, default: false },
    completedAt: { type: String, required: true },
    monthKey: { type: String, required: true },
  },
  { versionKey: false }
);

const notificationSchema = new Schema<NotificationDoc>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    listingId: { type: String, default: null },
    read: { type: Boolean, required: true, default: false },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);
notificationSchema.index({ userId: 1, read: 1 });

const reportSchema = new Schema<ReportDoc>(
  {
    _id: { type: String, required: true },
    listingId: { type: String, required: true },
    listingCode: { type: String, required: true },
    listingTitle: { type: String, required: true },
    reporterId: { type: String, required: true },
    reason: { type: String, required: true },
    details: { type: String, default: '' },
    status: { type: String, required: true, enum: REPORT_STATUSES },
    resolutionNote: { type: String, default: null },
    resolvedBy: { type: String, default: null },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);
reportSchema.index({ listingId: 1, reporterId: 1 }, { unique: true });

const auditLogSchema = new Schema<AuditLogDoc>(
  {
    _id: { type: String, required: true },
    actorId: { type: String, required: true },
    actorName: { type: String, required: true },
    action: { type: String, required: true },
    targetType: {
      type: String,
      required: true,
      enum: ['listing', 'user', 'report', 'category', 'policy', 'auth'],
    },
    targetId: { type: String, required: true },
    previousState: { type: String, default: null },
    newState: { type: String, default: null },
    reason: { type: String, required: true },
    timestamp: { type: String, required: true },
    createdAtMs: { type: Number, required: true },
  },
  { versionKey: false }
);

const rejectAuditMutation = function () {
  throw new Error('Audit logs are append-only and cannot be modified or deleted.');
};
auditLogSchema.pre('updateOne', rejectAuditMutation);
auditLogSchema.pre('updateMany', rejectAuditMutation);
auditLogSchema.pre('findOneAndUpdate', rejectAuditMutation);
auditLogSchema.pre('deleteOne', rejectAuditMutation);
auditLogSchema.pre('deleteMany', rejectAuditMutation);
auditLogSchema.pre('findOneAndDelete', rejectAuditMutation);

export function createDbModels(conn: Connection): DbModels {
  return {
    College: conn.model<CollegeDoc>('College', collegeSchema),
    CollegeRequest: conn.model<CollegeRequestDoc>('CollegeRequest', collegeRequestSchema),
    User: conn.model<UserDoc>('User', userSchema),
    VerificationToken: conn.model<VerificationTokenDoc>('VerificationToken', verificationTokenSchema),
    RevokedToken: conn.model<RevokedTokenDoc>('RevokedToken', revokedTokenSchema),
    Category: conn.model<CategoryDoc>('Category', categorySchema),
    AppPolicy: conn.model<AppPolicyDoc>('AppPolicy', appPolicySchema),
    Listing: conn.model<ListingDoc>('Listing', listingSchema),
    SavedListing: conn.model<SavedListingDoc>('SavedListing', savedListingSchema),
    InteractionRequest: conn.model<InteractionRequestDoc>(
      'InteractionRequest',
      interactionRequestSchema
    ),
    CompletionRecord: conn.model<CompletionRecordDoc>('CompletionRecord', completionRecordSchema),
    Notification: conn.model<NotificationDoc>('Notification', notificationSchema),
    Report: conn.model<ReportDoc>('Report', reportSchema),
    AuditLog: conn.model<AuditLogDoc>('AuditLog', auditLogSchema),
  };
}

export type MongooseType = typeof mongoose;
