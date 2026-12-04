import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { withTransaction } from '../config/database.js';
import { logger } from '../config/logger.js';
import type {
  AccountProfile,
  CompletionRecord,
  InteractionRequest,
  InteractionRequestWithPeer,
  Listing,
  PublicOwnerProfile,
} from '../models/types.js';
import type { AuditRepository } from '../repositories/audit.repository.js';
import type { CompletionRepository } from '../repositories/completion.repository.js';
import type { ListingRepository } from '../repositories/listing.repository.js';
import type { NotificationRepository } from '../repositories/notification.repository.js';
import type { RequestRepository } from '../repositories/request.repository.js';
import {
  toAccountProfile,
  toPublicOwnerProfile,
  type UserRepository,
} from '../repositories/user.repository.js';
import { conflict, forbidden, notFound } from '../utils/errors.js';
import type { CreateRequestBody } from '../validators/interaction.validator.js';

const FALLBACK_PEER: PublicOwnerProfile = {
  id: 'unknown',
  name: 'Campus Student',
  college: 'NIT Trichy',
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

export class RequestService {
  constructor(
    private readonly db: DatabaseSync,
    private readonly requestRepo: RequestRepository,
    private readonly listingRepo: ListingRepository,
    private readonly completionRepo: CompletionRepository,
    private readonly userRepo: UserRepository,
    private readonly notificationRepo: NotificationRepository,
    private readonly auditRepo: AuditRepository
  ) {}

  private notifySafe(userId: string, title: string, body: string, listingId?: string) {
    try {
      this.notificationRepo.create({ userId, title, body, listingId });
    } catch (err) {
      logger.error('Notification creation failed (non-fatal)', {
        userId,
        listingId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  listForUser(userId: string): InteractionRequestWithPeer[] {
    const requests = this.requestRepo.findForUser(userId);
    const peerIds = requests.map((r) =>
      r.ownerId === userId ? r.proposerId : r.ownerId
    );
    const peers = this.userRepo.findByIds(peerIds);

    return requests.map((r) => {
      const peerId = r.ownerId === userId ? r.proposerId : r.ownerId;
      const peerEntity = peers.get(peerId);
      const peer = peerEntity
        ? toPublicOwnerProfile(toAccountProfile(peerEntity))
        : FALLBACK_PEER;
      return { ...r, peer };
    });
  }

  submit(
    actor: AccountProfile,
    listingId: string,
    input: CreateRequestBody
  ): InteractionRequest {
    const listing = this.listingRepo.findById(listingId);
    if (!listing || listing.status === 'Removed') {
      throw notFound('Listing not found.');
    }
    if (!listing.campusScope.toLowerCase().includes(actor.college.toLowerCase())) {
      throw forbidden('Cannot interact with listings outside your verified campus.');
    }
    if (listing.ownerId === actor.id) {
      throw forbidden('You cannot submit a request on your own listing.');
    }
    if (listing.status !== 'Active') {
      throw conflict(
        `This listing is currently ${listing.status}. New requests are disabled.`,
        'LISTING_UNAVAILABLE'
      );
    }

    const existing = this.requestRepo.findActiveByListingAndProposer(listing.id, actor.id);
    if (existing) {
      throw conflict(
        'You already have an active request for this listing.',
        'DUPLICATE_REQUEST'
      );
    }

    const id = `req-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    const created = withTransaction(this.db, () => {
      const doubleCheck = this.requestRepo.findActiveByListingAndProposer(
        listing.id,
        actor.id
      );
      if (doubleCheck) {
        throw conflict(
          'You already have an active request for this listing.',
          'DUPLICATE_REQUEST'
        );
      }

      const req = this.requestRepo.create({
        id,
        listingId: listing.id,
        listingCode: listing.code,
        listingTitle: listing.title,
        listingType: listing.type,
        listingImage: listing.imageUrl,
        ownerId: listing.ownerId,
        proposerId: actor.id,
        offeredItem: input.offeredItem,
        message:
          input.message ||
          `Hi, I'd like to meet at ${input.handoverSpot} (${input.proposedTime}) to inspect the item.`,
        proposedTime: input.proposedTime,
        handoverSpot: input.handoverSpot,
      });

      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'REQUEST_CREATED',
        targetType: 'listing',
        targetId: listing.code,
        newState: 'Requested',
        reason: `${listing.type} interaction request submitted`,
      });

      return req;
    });

    this.notifySafe(
      listing.ownerId,
      `New ${listing.type.toLowerCase()} request on ${listing.code}`,
      `${actor.name} sent a request for "${listing.title}".`,
      listing.id
    );

    return created;
  }

  accept(
    actor: AccountProfile,
    requestId: string
  ): { request: InteractionRequest; listing: Listing } {
    const target = this.requestRepo.findById(requestId);
    if (!target) throw notFound('Interaction request not found.');
    if (target.ownerId !== actor.id) {
      throw forbidden('Only the listing owner can accept a request.');
    }
    if (target.status !== 'Requested') {
      throw conflict(
        `Cannot accept request in ${target.status} state.`,
        'STATE_CONFLICT'
      );
    }

    const { updatedRequest, updatedListing, competing } = withTransaction(this.db, () => {
      const reserved = this.listingRepo.reserveIfActive(target.listingId);
      if (!reserved) {
        throw conflict(
          'Listing is no longer Active and cannot be reserved.',
          'STATE_CONFLICT'
        );
      }

      const rejectedOthers = this.requestRepo.acceptRequestAndRejectCompeting(
        target.id,
        target.listingId
      );
      const nextReq = this.requestRepo.findById(target.id)!;
      const nextListing = this.listingRepo.findById(target.listingId)!;

      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'REQUEST_ACCEPTED',
        targetType: 'listing',
        targetId: target.listingCode,
        previousState: 'Active',
        newState: 'Reserved',
        reason: `Accepted request ${target.id}; listing reserved for handover`,
      });

      return {
        updatedRequest: nextReq,
        updatedListing: nextListing,
        competing: rejectedOthers,
      };
    });

    this.notifySafe(
      target.proposerId,
      `Request accepted on ${target.listingCode}`,
      `${actor.name} accepted your request and reserved "${target.listingTitle}" for handover at ${target.handoverSpot}.`,
      target.listingId
    );
    for (const other of competing) {
      this.notifySafe(
        other.proposerId,
        `Listing reserved: ${target.listingCode}`,
        `Another request was accepted for "${target.listingTitle}".`,
        target.listingId
      );
    }

    return { request: updatedRequest, listing: updatedListing };
  }

  reject(actor: AccountProfile, requestId: string): { request: InteractionRequest } {
    const target = this.requestRepo.findById(requestId);
    if (!target) throw notFound('Interaction request not found.');
    if (target.ownerId !== actor.id) {
      throw forbidden('Only the listing owner can reject a request.');
    }
    if (target.status !== 'Requested') {
      throw conflict(
        `Cannot reject request in ${target.status} state.`,
        'STATE_CONFLICT'
      );
    }

    const updated = withTransaction(this.db, () => {
      const next = this.requestRepo.updateStatus(target.id, 'Rejected')!;
      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'REQUEST_REJECTED',
        targetType: 'listing',
        targetId: target.listingCode,
        previousState: 'Requested',
        newState: 'Rejected',
        reason: `Owner declined request ${target.id}`,
      });
      return next;
    });

    this.notifySafe(
      target.proposerId,
      `Request declined on ${target.listingCode}`,
      `${actor.name} declined your request for "${target.listingTitle}".`,
      target.listingId
    );

    return { request: updated };
  }

  cancel(
    actor: AccountProfile,
    requestId: string
  ): { request: InteractionRequest; listing: Listing } {
    const target = this.requestRepo.findById(requestId);
    if (!target) throw notFound('Interaction request not found.');
    if (target.ownerId !== actor.id && target.proposerId !== actor.id) {
      throw forbidden('You are not a participant in this request.');
    }
    if (target.status !== 'Requested' && target.status !== 'Accepted') {
      throw conflict(
        `Cannot cancel request in ${target.status} state.`,
        'STATE_CONFLICT'
      );
    }

    const wasAccepted = target.status === 'Accepted';

    const { updatedRequest, updatedListing } = withTransaction(this.db, () => {
      const nextReq = this.requestRepo.updateStatus(target.id, 'Cancelled')!;
      let nextListing = this.listingRepo.findById(target.listingId)!;

      if (wasAccepted && nextListing.status === 'Reserved') {
        nextListing = this.listingRepo.updateStatus(target.listingId, 'Active')!;
        this.auditRepo.append({
          actorId: actor.id,
          actorName: actor.name,
          action: 'RESERVATION_RELEASED',
          targetType: 'listing',
          targetId: target.listingCode,
          previousState: 'Reserved',
          newState: 'Active',
          reason: `Accepted request ${target.id} cancelled; listing restored to Active`,
        });
      }

      return { updatedRequest: nextReq, updatedListing: nextListing };
    });

    if (wasAccepted) {
      const counterpartyId =
        actor.id === target.ownerId ? target.proposerId : target.ownerId;
      this.notifySafe(
        counterpartyId,
        `Reservation cancelled on ${target.listingCode}`,
        `${actor.name} cancelled the accepted handover; listing is available again.`,
        target.listingId
      );
    }

    return { request: updatedRequest, listing: updatedListing };
  }

  confirmHandover(
    actor: AccountProfile,
    requestId: string
  ): {
    request: InteractionRequest;
    listing: Listing;
    completed: boolean;
    completionRecord?: CompletionRecord;
  } {
    const target = this.requestRepo.findById(requestId);
    if (!target) throw notFound('Interaction request not found.');
    const isOwner = target.ownerId === actor.id;
    const isProposer = target.proposerId === actor.id;
    if (!isOwner && !isProposer) {
      throw forbidden('You are not a participant in this handover.');
    }

    // Idempotent if already Completed (FR-STATE-05)
    if (target.status === 'Completed') {
      const listing = this.listingRepo.findById(target.listingId)!;
      const existingComp = this.completionRepo.findByListingId(target.listingId) ?? undefined;
      return {
        request: target,
        listing,
        completed: true,
        ...(existingComp ? { completionRecord: existingComp } : {}),
      };
    }

    if (target.status !== 'Accepted') {
      throw conflict(
        'Handover confirmation is only allowed on Accepted requests.',
        'STATE_CONFLICT'
      );
    }

    const result = withTransaction(this.db, () => {
      const fresh = this.requestRepo.findById(requestId)!;
      if (fresh.status === 'Completed') {
        const listing = this.listingRepo.findById(fresh.listingId)!;
        const existingComp = this.completionRepo.findByListingId(fresh.listingId) ?? undefined;
        return {
          request: fresh,
          listing,
          completed: true,
          newlyCompleted: false,
          completionRecord: existingComp,
        };
      }

      const nextOwnerConfirmed = isOwner ? true : fresh.ownerConfirmed;
      const nextProposerConfirmed = isProposer ? true : fresh.proposerConfirmed;
      const bothConfirmed = nextOwnerConfirmed && nextProposerConfirmed;
      const nextStatus = bothConfirmed ? 'Completed' : 'Accepted';

      const updatedReq = this.requestRepo.updateConfirmation(
        fresh.id,
        nextOwnerConfirmed,
        nextProposerConfirmed,
        nextStatus
      )!;

      let updatedListing = this.listingRepo.findById(fresh.listingId)!;
      let completionRecord: CompletionRecord | undefined;
      let newlyCompleted = false;

      if (bothConfirmed) {
        updatedListing = this.listingRepo.updateStatus(fresh.listingId, 'Completed')!;
        const compRes = this.completionRepo.insertIdempotent({
          id: `comp-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
          listingId: fresh.listingId,
          listingCode: fresh.listingCode,
          listingType: fresh.listingType,
          category: updatedListing.category || 'Other',
          ownerId: fresh.ownerId,
          recipientId: fresh.proposerId,
        });
        completionRecord = compRes.record;
        newlyCompleted = compRes.inserted;

        if (compRes.inserted) {
          this.userRepo.incrementSwapsCount(fresh.ownerId);
          this.userRepo.incrementSwapsCount(fresh.proposerId);
          this.auditRepo.append({
            actorId: actor.id,
            actorName: actor.name,
            action: 'REUSE_COMPLETED',
            targetType: 'listing',
            targetId: fresh.listingCode,
            previousState: 'Reserved',
            newState: 'Completed',
            reason: `Two-sided handover confirmed (${fresh.listingType})`,
          });
        }
      }

      return {
        request: updatedReq,
        listing: updatedListing,
        completed: bothConfirmed,
        newlyCompleted,
        completionRecord,
      };
    });

    if (result.newlyCompleted) {
      this.notifySafe(
        target.ownerId,
        `Reuse completed for ${target.listingCode}`,
        `Both participants confirmed handover for "${target.listingTitle}".`,
        target.listingId
      );
      this.notifySafe(
        target.proposerId,
        `Reuse completed for ${target.listingCode}`,
        `Both participants confirmed handover for "${target.listingTitle}".`,
        target.listingId
      );
    }

    return {
      request: result.request,
      listing: result.listing,
      completed: result.completed,
      ...(result.completionRecord ? { completionRecord: result.completionRecord } : {}),
    };
  }
}
