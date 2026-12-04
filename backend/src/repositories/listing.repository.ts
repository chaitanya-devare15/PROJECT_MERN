import type { DatabaseSync } from 'node:sqlite';
import type {
  ListingCondition,
  ListingStatus,
  ListingType,
} from '../constants/domain.js';
import type { Listing } from '../models/types.js';
import { formatRelativeTime } from '../utils/time.js';

interface ListingRow {
  id: string;
  code: string;
  title: string;
  category: string;
  type: ListingType;
  status: ListingStatus;
  price_inr: number | null;
  exchange_for: string;
  condition: ListingCondition;
  campus_scope: string;
  notes: string;
  image_url: string;
  image_alt: string;
  owner_id: string;
  handover_spot: string;
  handover_guidance: string;
  moderation_reason: string | null;
  created_at_ms: number;
  updated_at: string;
}

export function mapRowToListing(row: ListingRow): Listing {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    category: row.category,
    postedAgo: formatRelativeTime(row.created_at_ms),
    createdAt: row.created_at_ms,
    updatedAt: row.updated_at,
    type: row.type,
    status: row.status,
    ...(row.price_inr !== null ? { priceInr: row.price_inr } : {}),
    exchangeFor: row.exchange_for,
    condition: row.condition,
    campusScope: row.campus_scope,
    notes: row.notes,
    imageUrl: row.image_url,
    imageAlt: row.image_alt,
    ownerId: row.owner_id,
    handoverSpot: row.handover_spot,
    handoverGuidance: row.handover_guidance,
    ...(row.moderation_reason ? { moderationReason: row.moderation_reason } : {}),
  };
}

export class ListingRepository {
  constructor(private readonly db: DatabaseSync) {}

  findById(id: string): Listing | null {
    const row = this.db
      .prepare('SELECT * FROM listings WHERE id = ?')
      .get(id) as ListingRow | undefined;
    return row ? mapRowToListing(row) : null;
  }

  findByIds(ids: string[]): Listing[] {
    if (ids.length === 0) return [];
    const placeholders = ids.map(() => '?').join(',');
    const rows = this.db
      .prepare(`SELECT * FROM listings WHERE id IN (${placeholders}) ORDER BY created_at_ms DESC`)
      .all(...ids) as unknown as ListingRow[];
    return rows.map(mapRowToListing);
  }

  findCampusPublic(college: string): Listing[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM listings
         WHERE status IN ('Active', 'Reserved', 'Completed')
           AND LOWER(campus_scope) LIKE LOWER(?)
         ORDER BY created_at_ms DESC, id ASC`
      )
      .all(`%${college}%`) as unknown as ListingRow[];
    return rows.map(mapRowToListing);
  }

  findByOwner(ownerId: string): Listing[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM listings
         WHERE owner_id = ? AND status != 'Removed'
         ORDER BY created_at_ms DESC, id ASC`
      )
      .all(ownerId) as unknown as ListingRow[];
    return rows.map(mapRowToListing);
  }

  findAllForAdmin(status?: string): Listing[] {
    const rows = status
      ? (this.db
          .prepare('SELECT * FROM listings WHERE status = ? ORDER BY created_at_ms DESC')
          .all(status) as unknown as ListingRow[])
      : (this.db
          .prepare('SELECT * FROM listings ORDER BY created_at_ms DESC')
          .all() as unknown as ListingRow[]);
    return rows.map(mapRowToListing);
  }

  getPreModerationEnabled(): boolean {
    const row = this.db
      .prepare("SELECT value FROM app_policies WHERE key = 'pre_moderation_enabled'")
      .get() as { value: string } | undefined;
    return row?.value === 'true';
  }

  setPreModerationEnabled(enabled: boolean): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO app_policies (key, value, updated_at) VALUES ('pre_moderation_enabled', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      )
      .run(enabled ? 'true' : 'false', now);
  }

  create(input: {
    id: string;
    code: string;
    title: string;
    category: string;
    type: ListingType;
    status: ListingStatus;
    priceInr: number | null;
    exchangeFor: string;
    condition: ListingCondition;
    campusScope: string;
    notes: string;
    imageUrl: string;
    imageAlt: string;
    ownerId: string;
    handoverSpot: string;
    handoverGuidance: string;
  }): Listing {
    const createdAtMs = Date.now();
    const updatedAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO listings (
          id, code, title, category, type, status, price_inr, exchange_for, condition,
          campus_scope, notes, image_url, image_alt, owner_id, handover_spot,
          handover_guidance, moderation_reason, created_at_ms, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`
      )
      .run(
        input.id,
        input.code,
        input.title,
        input.category,
        input.type,
        input.status,
        input.priceInr,
        input.exchangeFor,
        input.condition,
        input.campusScope,
        input.notes,
        input.imageUrl,
        input.imageAlt,
        input.ownerId,
        input.handoverSpot,
        input.handoverGuidance,
        createdAtMs,
        updatedAt
      );
    return this.findById(input.id)!;
  }

  update(
    id: string,
    updates: {
      title: string;
      category: string;
      type: ListingType;
      status: ListingStatus;
      priceInr: number | null;
      exchangeFor: string;
      condition: ListingCondition;
      notes: string;
      imageUrl: string;
      imageAlt: string;
      handoverSpot: string;
      handoverGuidance: string;
    }
  ): Listing | null {
    const updatedAt = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE listings SET
          title = ?, category = ?, type = ?, status = ?, price_inr = ?, exchange_for = ?,
          condition = ?, notes = ?, image_url = ?, image_alt = ?, handover_spot = ?,
          handover_guidance = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        updates.title,
        updates.category,
        updates.type,
        updates.status,
        updates.priceInr,
        updates.exchangeFor,
        updates.condition,
        updates.notes,
        updates.imageUrl,
        updates.imageAlt,
        updates.handoverSpot,
        updates.handoverGuidance,
        updatedAt,
        id
      );
    return this.findById(id);
  }

  updateStatus(
    id: string,
    status: ListingStatus,
    moderationReason?: string | null
  ): Listing | null {
    const updatedAt = new Date().toISOString();
    if (moderationReason !== undefined) {
      this.db
        .prepare(
          'UPDATE listings SET status = ?, moderation_reason = ?, updated_at = ? WHERE id = ?'
        )
        .run(status, moderationReason, updatedAt, id);
    } else {
      this.db
        .prepare('UPDATE listings SET status = ?, updated_at = ? WHERE id = ?')
        .run(status, updatedAt, id);
    }
    return this.findById(id);
  }

  reserveIfActive(id: string): boolean {
    const result = this.db
      .prepare(
        `UPDATE listings SET status = 'Reserved', updated_at = ? WHERE id = ? AND status = 'Active'`
      )
      .run(new Date().toISOString(), id);
    return Number(result.changes) === 1;
  }

  getStatusCounts(): { active: number; pendingModeration: number } {
    const row = this.db
      .prepare(
        `SELECT
          SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) AS active,
          SUM(CASE WHEN status = 'Pending Moderation' THEN 1 ELSE 0 END) AS pendingModeration
         FROM listings`
      )
      .get() as { active: number | null; pendingModeration: number | null };
    return {
      active: row.active || 0,
      pendingModeration: row.pendingModeration || 0,
    };
  }
}
