import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { withTransaction } from '../config/database.js';
import { logger } from '../config/logger.js';
import { DEFAULT_PILOT_COLLEGE, type ListingStatus } from '../constants/domain.js';
import type {
  AccountProfile,
  InteractionRequest,
  Listing,
  ListingWithOwner,
  PublicOwnerProfile,
} from '../models/types.js';
import type { AuditRepository } from '../repositories/audit.repository.js';
import type { CategoryRepository } from '../repositories/category.repository.js';
import type { ListingRepository } from '../repositories/listing.repository.js';
import type { NotificationRepository } from '../repositories/notification.repository.js';
import type { ReportRepository } from '../repositories/report.repository.js';
import type { RequestRepository } from '../repositories/request.repository.js';
import type { SavedRepository } from '../repositories/saved.repository.js';
import {
  toAccountProfile,
  toPublicOwnerProfile,
  type UserRepository,
} from '../repositories/user.repository.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import type {
  CreateOrUpdateListingBody,
  ListListingsQuery,
} from '../validators/listing.validator.js';

const FALLBACK_OWNER: PublicOwnerProfile = {
  id: 'unknown',
  name: 'Campus Student',
  college: DEFAULT_PILOT_COLLEGE,
  department: '',
  hostel: '',
  swapsCount: 0,
  role: 'student',
  verificationStatus: 'Verified',
  initials: 'CS',
  privacy: {
    showDepartment: false,
    showHostel: false,
    allowHandoverContact: true,
  },
};

export class ListingService {
  constructor(
    private readonly db: DatabaseSync,
    private readonly listingRepo: ListingRepository,
    private readonly categoryRepo: CategoryRepository,
    private readonly userRepo: UserRepository,
    private readonly savedRepo: SavedRepository,
    private readonly requestRepo: RequestRepository,
    private readonly reportRepo: ReportRepository,
    private readonly notificationRepo: NotificationRepository,
    private readonly auditRepo: AuditRepository
  ) {}

  private attachOwners(listings: Listing[]): ListingWithOwner[] {
    const ownerIds = listings.map((l) => l.ownerId);
    const users = this.userRepo.findByIds(ownerIds);
    return listings.map((l) => {
      const ownerEntity = users.get(l.ownerId);
      const owner = ownerEntity
        ? toPublicOwnerProfile(toAccountProfile(ownerEntity))
        : FALLBACK_OWNER;
      return { ...l, owner };
    });
  }

  list(
    currentUser: AccountProfile | undefined,
    query: ListListingsQuery
  ): {
    listings: ListingWithOwner[];
    preModerationEnabled: boolean;
    meta: { total: number; page: number; limit: number };
  } {
    const preModerationEnabled = this.listingRepo.getPreModerationEnabled();

    if (query.mine) {
      if (!currentUser) {
        return {
          listings: [],
          preModerationEnabled,
          meta: { total: 0, page: query.page, limit: query.limit },
        };
      }
      const ownListings = this.listingRepo.findByOwner(currentUser.id);
      const withOwners = this.attachOwners(ownListings);
      return {
        listings: withOwners,
        preModerationEnabled,
        meta: { total: withOwners.length, page: 1, limit: withOwners.length || 50 },
      };
    }

    const college = currentUser?.college || DEFAULT_PILOT_COLLEGE;
    const campusListings = this.listingRepo.findCampusPublic(college);
    const savedIds = currentUser ? new Set(this.savedRepo.getSavedIds(currentUser.id)) : new Set<string>();
    const ownerMap = this.userRepo.findByIds(campusListings.map((l) => l.ownerId));

    const qLower = query.q.toLowerCase();

    const filtered = campusListings.filter((item) => {
      if (query.availability === 'active' && item.status !== 'Active') return false;
      if (query.category !== 'All' && item.category !== query.category) return false;
      if (query.type !== 'All' && item.type !== query.type) return false;
      if (query.condition !== 'All' && item.condition !== query.condition) return false;
      if (query.savedOnly && !savedIds.has(item.id)) return false;

      if (query.minPrice !== null || query.maxPrice !== null) {
        if (item.type !== 'Sale') return false;
        const price = item.priceInr ?? 0;
        if (query.minPrice !== null && price < query.minPrice) return false;
        if (query.maxPrice !== null && price > query.maxPrice) return false;
      }

      if (!qLower) return true;
      const owner = ownerMap.get(item.ownerId);
      return (
        item.title.toLowerCase().includes(qLower) ||
        item.notes.toLowerCase().includes(qLower) ||
        item.exchangeFor.toLowerCase().includes(qLower) ||
        item.code.toLowerCase().includes(qLower) ||
        (owner?.name.toLowerCase().includes(qLower) ?? false) ||
        (owner?.privacy.showHostel && owner.hostel.toLowerCase().includes(qLower))
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      if (query.sort === 'price-asc') {
        return (a.priceInr ?? Number.MAX_SAFE_INTEGER) - (b.priceInr ?? Number.MAX_SAFE_INTEGER);
      }
      if (query.sort === 'price-desc') {
        return (b.priceInr ?? -1) - (a.priceInr ?? -1);
      }
      return b.createdAt - a.createdAt || a.id.localeCompare(b.id);
    });

    const total = sorted.length;
    const offset = (query.page - 1) * query.limit;
    const paged = sorted.slice(offset, offset + query.limit);

    return {
      listings: this.attachOwners(paged),
      preModerationEnabled,
      meta: { total, page: query.page, limit: query.limit },
    };
  }

  getById(
    listingId: string,
    currentUser: AccountProfile | undefined
  ): {
    listing: Listing;
    owner: PublicOwnerProfile;
    existingRequest?: InteractionRequest;
    alreadyReportedByMe: boolean;
  } {
    const listing = this.listingRepo.findById(listingId);
    if (!listing) throw notFound('Listing not found.');

    const isOwner = currentUser?.id === listing.ownerId;
    const isAdmin = currentUser?.role === 'admin';
    const isPublicState =
      listing.status === 'Active' ||
      listing.status === 'Reserved' ||
      listing.status === 'Completed';

    if (!isPublicState && !isOwner && !isAdmin) {
      throw notFound('Listing not found.');
    }

    if (
      currentUser &&
      !isAdmin &&
      !listing.campusScope.toLowerCase().includes(currentUser.college.toLowerCase())
    ) {
      throw forbidden('Listing belongs to another campus community.');
    }

    const ownerEntity = this.userRepo.findById(listing.ownerId);
    const owner = ownerEntity
      ? toPublicOwnerProfile(toAccountProfile(ownerEntity))
      : FALLBACK_OWNER;

    const existingRequest = currentUser
      ? this.requestRepo.findActiveByListingAndProposer(listing.id, currentUser.id) ?? undefined
      : undefined;

    const alreadyReportedByMe = currentUser
      ? Boolean(this.reportRepo.findByListingAndReporter(listing.id, currentUser.id))
      : false;

    return {
      listing,
      owner,
      ...(existingRequest ? { existingRequest } : {}),
      alreadyReportedByMe,
    };
  }

  create(actor: AccountProfile, input: CreateOrUpdateListingBody): ListingWithOwner {
    if (actor.role === 'admin') {
      throw forbidden('Admin accounts cannot publish student marketplace listings.');
    }

    const category = this.categoryRepo.findByName(input.category);
    if (!category || !category.active) {
      throw badRequest('Please select an active approved category.', 'VALIDATION_ERROR', [
        { field: 'category', message: 'Invalid or disabled category.' },
      ]);
    }

    const preMod = this.listingRepo.getPreModerationEnabled();
    const targetStatus: ListingStatus = input.asDraft
      ? 'Draft'
      : preMod
        ? 'Pending Moderation'
        : 'Active';

    const id = `rl-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    const code = `#RL-${crypto.randomInt(4100, 9999)}`;

    const exchangeFor =
      input.type === 'Donation'
        ? input.exchangeFor?.trim() || 'Free donation · No payment required'
        : input.type === 'Sale'
          ? input.exchangeFor?.trim() ||
            `Selling for ₹${input.priceInr} · Campus handover`
          : input.exchangeFor!.trim();

    const notes =
      input.notes?.trim() ||
      'Available for in-person inspection on campus before confirming.';

    const created = withTransaction(this.db, () => {
      const listing = this.listingRepo.create({
        id,
        code,
        title: input.title,
        category: category.name,
        type: input.type,
        status: targetStatus,
        priceInr: input.type === 'Sale' ? input.priceInr! : null,
        exchangeFor,
        condition: input.condition,
        campusScope: `${actor.college} Only`,
        notes,
        imageUrl: input.imageUrl || 'svg:breadboard',
        imageAlt: input.title,
        ownerId: actor.id,
        handoverSpot: input.handoverSpot,
        handoverGuidance: `Inspect item condition before confirming. Suggested spot: ${input.handoverSpot}.`,
      });

      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: input.asDraft ? 'LISTING_DRAFT_SAVED' : 'LISTING_CREATED',
        targetType: 'listing',
        targetId: listing.code,
        newState: listing.status,
        reason: `${listing.type} listing created in ${listing.category}`,
      });

      return listing;
    });

    return {
      ...created,
      owner: toPublicOwnerProfile(actor),
    };
  }

  update(
    actor: AccountProfile,
    listingId: string,
    input: CreateOrUpdateListingBody
  ): ListingWithOwner {
    const existing = this.listingRepo.findById(listingId);
    if (!existing) throw notFound('Listing not found.');
    if (existing.ownerId !== actor.id) {
      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'UNAUTHORIZED_LISTING_EDIT',
        targetType: 'listing',
        targetId: existing.code,
        reason: 'Non-owner attempted to edit listing',
      });
      throw forbidden('You can only edit your own listings.');
    }

    if (!['Draft', 'Active', 'Pending Moderation', 'Rejected'].includes(existing.status)) {
      throw conflict(
        `Listings in ${existing.status} state cannot be edited.`,
        'STATE_CONFLICT'
      );
    }

    if (input.expectedUpdatedAt && input.expectedUpdatedAt !== existing.updatedAt) {
      throw conflict(
        'This listing was updated elsewhere. Refresh to load the latest version.',
        'STATE_CONFLICT'
      );
    }

    const category = this.categoryRepo.findByName(input.category);
    if (!category || !category.active) {
      throw badRequest('Please select an active approved category.', 'VALIDATION_ERROR', [
        { field: 'category', message: 'Invalid or disabled category.' },
      ]);
    }

    const preMod = this.listingRepo.getPreModerationEnabled();
    const targetStatus: ListingStatus = input.asDraft
      ? 'Draft'
      : preMod
        ? 'Pending Moderation'
        : 'Active';

    const exchangeFor =
      input.type === 'Donation'
        ? input.exchangeFor?.trim() || 'Free donation · No payment required'
        : input.type === 'Sale'
          ? input.exchangeFor?.trim() ||
            `Selling for ₹${input.priceInr} · Campus handover`
          : input.exchangeFor!.trim();

    const updated = withTransaction(this.db, () => {
      const next = this.listingRepo.update(listingId, {
        title: input.title,
        category: category.name,
        type: input.type,
        status: targetStatus,
        priceInr: input.type === 'Sale' ? input.priceInr! : null,
        exchangeFor,
        condition: input.condition,
        notes:
          input.notes?.trim() ||
          'Available for in-person inspection on campus before confirming.',
        imageUrl: input.imageUrl || existing.imageUrl,
        imageAlt: input.title,
        handoverSpot: input.handoverSpot,
        handoverGuidance: `Inspect item condition before confirming. Suggested spot: ${input.handoverSpot}.`,
      })!;

      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'LISTING_UPDATED',
        targetType: 'listing',
        targetId: next.code,
        previousState: existing.status,
        newState: next.status,
        reason: 'Updated listing details',
      });
      return next;
    });

    return { ...updated, owner: toPublicOwnerProfile(actor) };
  }

  publishDraft(actor: AccountProfile, listingId: string): ListingWithOwner {
    const existing = this.listingRepo.findById(listingId);
    if (!existing) throw notFound('Listing not found.');
    if (existing.ownerId !== actor.id) {
      throw forbidden('You can only publish your own listings.');
    }
    if (existing.status !== 'Draft') {
      throw conflict('Only Draft listings can be published from draft.', 'STATE_CONFLICT');
    }

    const category = this.categoryRepo.findByName(existing.category);
    if (!category || !category.active) {
      throw badRequest(
        'Cannot publish because the listing category is no longer active.',
        'VALIDATION_ERROR'
      );
    }

    const nextStatus: ListingStatus = this.listingRepo.getPreModerationEnabled()
      ? 'Pending Moderation'
      : 'Active';

    const updated = withTransaction(this.db, () => {
      const next = this.listingRepo.updateStatus(listingId, nextStatus)!;
      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'LISTING_PUBLISHED',
        targetType: 'listing',
        targetId: next.code,
        previousState: 'Draft',
        newState: nextStatus,
        reason: 'Published draft listing',
      });
      return next;
    });

    return { ...updated, owner: toPublicOwnerProfile(actor) };
  }

  remove(actor: AccountProfile, listingId: string): Listing {
    const existing = this.listingRepo.findById(listingId);
    if (!existing) throw notFound('Listing not found.');
    if (existing.ownerId !== actor.id) {
      throw forbidden('You can only remove your own listings.');
    }
    if (existing.status === 'Removed') {
      return existing;
    }
    if (existing.status === 'Completed') {
      throw conflict('Completed listings cannot be removed.', 'STATE_CONFLICT');
    }

    const { removed, cancelledRequests } = withTransaction(this.db, () => {
      const updated = this.listingRepo.updateStatus(listingId, 'Removed')!;
      const cancelled = this.requestRepo.cancelOpenByListing(listingId);
      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'LISTING_REMOVED',
        targetType: 'listing',
        targetId: existing.code,
        previousState: existing.status,
        newState: 'Removed',
        reason: 'Removed by listing owner',
      });
      return { removed: updated, cancelledRequests: cancelled };
    });

    // Notify affected proposers safely outside transaction rollback (FR-NOTIF-03)
    for (const req of cancelledRequests) {
      try {
        this.notificationRepo.create({
          userId: req.proposerId,
          title: `Listing removed: ${existing.code}`,
          body: `The owner removed "${existing.title}", so your request was closed.`,
        });
      } catch (err) {
        logger.error('Failed to notify proposer on listing removal', {
          listingId,
          proposerId: req.proposerId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return removed;
  }
}
