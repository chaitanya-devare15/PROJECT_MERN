import type { DatabaseSync } from 'node:sqlite';
import type { InteractionStatus, ListingType } from '../constants/domain.js';
import type { InteractionRequest } from '../models/types.js';

interface RequestRow {
  id: string;
  listing_id: string;
  listing_code: string;
  listing_title: string;
  listing_type: ListingType;
  listing_image: string;
  owner_id: string;
  proposer_id: string;
  offered_item: string;
  message: string;
  proposed_time: string;
  handover_spot: string;
  status: InteractionStatus;
  owner_confirmed: number;
  proposer_confirmed: number;
  created_at: string;
  updated_at: string;
}

function mapRow(row: RequestRow): InteractionRequest {
  return {
    id: row.id,
    listingId: row.listing_id,
    listingCode: row.listing_code,
    listingTitle: row.listing_title,
    listingType: row.listing_type,
    listingImage: row.listing_image,
    ownerId: row.owner_id,
    proposerId: row.proposer_id,
    offeredItem: row.offered_item,
    message: row.message,
    proposedTime: row.proposed_time,
    handoverSpot: row.handover_spot,
    status: row.status,
    ownerConfirmed: row.owner_confirmed === 1,
    proposerConfirmed: row.proposer_confirmed === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class RequestRepository {
  constructor(private readonly db: DatabaseSync) {}

  findById(id: string): InteractionRequest | null {
    const row = this.db
      .prepare('SELECT * FROM interaction_requests WHERE id = ?')
      .get(id) as RequestRow | undefined;
    return row ? mapRow(row) : null;
  }

  findForUser(userId: string): InteractionRequest[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM interaction_requests
         WHERE owner_id = ? OR proposer_id = ?
         ORDER BY rowid DESC`
      )
      .all(userId, userId) as unknown as RequestRow[];
    return rows.map(mapRow);
  }

  findActiveByListingAndProposer(
    listingId: string,
    proposerId: string
  ): InteractionRequest | null {
    const row = this.db
      .prepare(
        `SELECT * FROM interaction_requests
         WHERE listing_id = ? AND proposer_id = ? AND status IN ('Requested', 'Accepted')
         LIMIT 1`
      )
      .get(listingId, proposerId) as RequestRow | undefined;
    return row ? mapRow(row) : null;
  }

  findOpenByListing(listingId: string): InteractionRequest[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM interaction_requests
         WHERE listing_id = ? AND status IN ('Requested', 'Accepted')`
      )
      .all(listingId) as unknown as RequestRow[];
    return rows.map(mapRow);
  }

  create(input: {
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
  }): InteractionRequest {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO interaction_requests (
          id, listing_id, listing_code, listing_title, listing_type, listing_image,
          owner_id, proposer_id, offered_item, message, proposed_time, handover_spot,
          status, owner_confirmed, proposer_confirmed, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Requested', 0, 0, ?, ?)`
      )
      .run(
        input.id,
        input.listingId,
        input.listingCode,
        input.listingTitle,
        input.listingType,
        input.listingImage,
        input.ownerId,
        input.proposerId,
        input.offeredItem,
        input.message,
        input.proposedTime,
        input.handoverSpot,
        now,
        now
      );
    return this.findById(input.id)!;
  }

  acceptRequestAndRejectCompeting(requestId: string, listingId: string): InteractionRequest[] {
    const now = new Date().toISOString();
    const competing = this.db
      .prepare(
        `SELECT * FROM interaction_requests
         WHERE listing_id = ? AND id != ? AND status = 'Requested'`
      )
      .all(listingId, requestId) as unknown as RequestRow[];

    this.db
      .prepare(
        `UPDATE interaction_requests SET status = 'Accepted', updated_at = ? WHERE id = ?`
      )
      .run(now, requestId);

    this.db
      .prepare(
        `UPDATE interaction_requests SET status = 'Rejected', updated_at = ?
         WHERE listing_id = ? AND id != ? AND status = 'Requested'`
      )
      .run(now, listingId, requestId);

    return competing.map(mapRow);
  }

  updateStatus(id: string, status: InteractionStatus): InteractionRequest | null {
    this.db
      .prepare('UPDATE interaction_requests SET status = ?, updated_at = ? WHERE id = ?')
      .run(status, new Date().toISOString(), id);
    return this.findById(id);
  }

  cancelOpenByListing(listingId: string): InteractionRequest[] {
    const open = this.findOpenByListing(listingId);
    if (open.length === 0) return [];
    this.db
      .prepare(
        `UPDATE interaction_requests SET status = 'Cancelled', updated_at = ?
         WHERE listing_id = ? AND status IN ('Requested', 'Accepted')`
      )
      .run(new Date().toISOString(), listingId);
    return open;
  }

  updateConfirmation(
    id: string,
    ownerConfirmed: boolean,
    proposerConfirmed: boolean,
    status: InteractionStatus
  ): InteractionRequest | null {
    this.db
      .prepare(
        `UPDATE interaction_requests
         SET owner_confirmed = ?, proposer_confirmed = ?, status = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        ownerConfirmed ? 1 : 0,
        proposerConfirmed ? 1 : 0,
        status,
        new Date().toISOString(),
        id
      );
    return this.findById(id);
  }
}
