import crypto from 'node:crypto';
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
    private readonly requestRepo: RequestRepository,
    private readonly listingRepo: ListingRepository,
    private readonly completionRepo: CompletionRepository,
    private readonly userRepo: UserRepository,
    private readonly notificationRepo: NotificationRepository,
    private readonly auditRepo: AuditRepository
  ) {}

  private async notifySafe(
    userId: string,
    title: string,
    body: string,
    listingId?: string
  ): Promise<void> {
    try {
      await this.notificationRepo.create({ userId, title, body, listingId });
    } catch (err) {
      logger.error('Notification creation failed (non-fatal)', {
        userId,
        listingId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async listForUser(userId: string): Promise<InteractionRequestWithPeer[]> {
    const requests = await this.requestRepo.findForUser(userId);
    const peerIds = requests.map((r) =>
      r.ownerId === userId ? r.proposerId : r.ownerId
    );
    const peers = await this.userRepo.findByIds(peerIds);

    return requests.map((r) => {
      const peerId = r.ownerId === userId ? r.proposerId : r.ownerId;
      const peerEntity = peers.get(peerId);
      const peer = peerEntity
        ? toPublicOwnerProfile(toAccountProfile(peerEntity))
        : FALLBACK_PEER;
      return { ...r, peer };
    });
  }

  async submit(
    actor: AccountProfile,
    listingId: string,
    input: CreateRequestBody
  ): Promise<InteractionRequest> {
    const listing = await this.listingRepo.findById(listingId);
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

    const existing = await this.requestRepo.findActiveByListingAndProposer(
      listing.id,
      actor.id
    );
    if (existing) {
      throw conflict(
        'You already have an active request for this listing.',
        'DUPLICATE_REQUEST'
      );
    }

    const id = `req-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    const created = await this.requestRepo.create({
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

    await this.auditRepo.append({
      actorId: actor.id,
      actorName: actor.name,
      action: 'REQUEST_CREATED',
      targetType: 'listing',
      targetId: listing.code,
      newState: 'Requested',
      reason: `${listing.type} interaction request submitted`,
    });

    await this.notifySafe(
      listing.ownerId,
      `New ${listing.type.toLowerCase()} request on ${listing.code}`,
      `${actor.name} sent a request for "${listing.title}".`,
      listing.id
    );

    return created;
  }

  async accept(
    actor: AccountProfile,
    requestId: string
  ): Promise<{ request: InteractionRequest; listing: Listing }> {
    const target = await this.requestRepo.findById(requestId);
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

    // Atomic single-document reserve precondition prevents concurrent double-accept
    const reserved = await this.listingRepo.reserveIfActive(target.listingId);
    if (!reserved) {
      throw conflict(
        'Listing is no longer Active and cannot be reserved.',
        'STATE_CONFLICT'
      );
    }

    const competing = await this.requestRepo.acceptRequestAndRejectCompeting(
      target.id,
      target.listingId
    );
    const updatedRequest = (await this.requestRepo.findById(target.id))!;
    const updatedListing = (await this.listingRepo.findById(target.listingId))!;

    await this.auditRepo.append({
      actorId: actor.id,
      actorName: actor.name,
      action: 'REQUEST_ACCEPTED',
      targetType: 'listing',
      targetId: target.listingCode,
      previousState: 'Active',
      newState: 'Reserved',
      reason: `Accepted request ${target.id}; listing reserved for handover`,
    });

    await this.notifySafe(
      target.proposerId,
      `Request accepted on ${target.listingCode}`,
      `${actor.name} accepted your request and reserved "${target.listingTitle}" for handover at ${target.handoverSpot}.`,
      target.listingId
    );
    for (const other of competing) {
      await this.notifySafe(
        other.proposerId,
        `Listing reserved: ${target.listingCode}`,
        `Another request was accepted for "${target.listingTitle}".`,
        target.listingId
      );
    }

    return { request: updatedRequest, listing: updatedListing };
  }

  async reject(
    actor: AccountProfile,
    requestId: string
  ): Promise<{ request: InteractionRequest }> {
    const target = await this.requestRepo.findById(requestId);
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

    const next = (await this.requestRepo.updateStatus(target.id, 'Rejected'))!;
    await this.auditRepo.append({
      actorId: actor.id,
      actorName: actor.name,
      action: 'REQUEST_REJECTED',
      targetType: 'listing',
      targetId: target.listingCode,
      previousState: 'Requested',
      newState: 'Rejected',
      reason: `Owner declined request ${target.id}`,
    });

    await this.notifySafe(
      target.proposerId,
      `Request declined on ${target.listingCode}`,
      `${actor.name} declined your request for "${target.listingTitle}".`,
      target.listingId
    );

    return { request: next };
  }

  async cancel(
    actor: AccountProfile,
    requestId: string
  ): Promise<{ request: InteractionRequest; listing: Listing }> {
    const target = await this.requestRepo.findById(requestId);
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
    const nextReq = (await this.requestRepo.updateStatus(target.id, 'Cancelled'))!;
    let nextListing = (await this.listingRepo.findById(target.listingId))!;

    if (wasAccepted && nextListing.status === 'Reserved') {
      nextListing = (await this.listingRepo.updateStatus(target.listingId, 'Active'))!;
      await this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'RESERVATION_RELEASED',
        targetType: 'listing',
        targetId: target.listingCode,
        previousState: 'Reserved',
        newState: 'Active',
        reason: `Accepted request ${target.id} cancelled; listing restored to Active`,
      });

      const counterpartyId =
        actor.id === target.ownerId ? target.proposerId : target.ownerId;
      await this.notifySafe(
        counterpartyId,
        `Reservation cancelled on ${target.listingCode}`,
        `${actor.name} cancelled the accepted handover; listing is available again.`,
        target.listingId
      );
    }

    return { request: nextReq, listing: nextListing };
  }

  async confirmHandover(
    actor: AccountProfile,
    requestId: string
  ): Promise<{
    request: InteractionRequest;
    listing: Listing;
    completed: boolean;
    completionRecord?: CompletionRecord;
  }> {
    const target = await this.requestRepo.findById(requestId);
    if (!target) throw notFound('Interaction request not found.');
    const isOwner = target.ownerId === actor.id;
    const isProposer = target.proposerId === actor.id;
    if (!isOwner && !isProposer) {
      throw forbidden('You are not a participant in this handover.');
    }

    if (target.status === 'Completed') {
      const listing = (await this.listingRepo.findById(target.listingId))!;
      const existingComp =
        (await this.completionRepo.findByListingId(target.listingId)) ?? undefined;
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

    const { updated, transitionedToCompleted } = await this.requestRepo.confirmSide(
      target.id,
      isOwner
    );
    const updatedReq = updated!;
    let updatedListing = (await this.listingRepo.findById(target.listingId))!;
    let completionRecord: CompletionRecord | undefined;

    if (updatedReq.status === 'Completed') {
      updatedListing = (await this.listingRepo.updateStatus(
        target.listingId,
        'Completed'
      ))!;
      const compRes = await this.completionRepo.insertIdempotent({
        id: `comp-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
        listingId: target.listingId,
        listingCode: target.listingCode,
        listingType: target.listingType,
        category: updatedListing.category || 'Other',
        ownerId: target.ownerId,
        recipientId: target.proposerId,
      });
      completionRecord = compRes.record;

      if (compRes.inserted || transitionedToCompleted) {
        if (compRes.inserted) {
          await Promise.all([
            this.userRepo.incrementSwapsCount(target.ownerId),
            this.userRepo.incrementSwapsCount(target.proposerId),
          ]);
          await this.auditRepo.append({
            actorId: actor.id,
            actorName: actor.name,
            action: 'REUSE_COMPLETED',
            targetType: 'listing',
            targetId: target.listingCode,
            previousState: 'Reserved',
            newState: 'Completed',
            reason: `Two-sided handover confirmed (${target.listingType})`,
          });

          await this.notifySafe(
            target.ownerId,
            `Reuse completed for ${target.listingCode}`,
            `Both participants confirmed handover for "${target.listingTitle}".`,
            target.listingId
          );
          await this.notifySafe(
            target.proposerId,
            `Reuse completed for ${target.listingCode}`,
            `Both participants confirmed handover for "${target.listingTitle}".`,
            target.listingId
          );
        }
      }
    }

    return {
      request: updatedReq,
      listing: updatedListing,
      completed: updatedReq.status === 'Completed',
      ...(completionRecord ? { completionRecord } : {}),
    };
  }
}
