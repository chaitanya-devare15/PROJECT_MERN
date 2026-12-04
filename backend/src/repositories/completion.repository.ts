import type { DatabaseSync } from 'node:sqlite';
import type { ListingType } from '../constants/domain.js';
import type { CompletionRecord } from '../models/types.js';

interface CompletionRow {
  id: string;
  listing_id: string;
  listing_code: string;
  listing_type: ListingType;
  category: string;
  owner_id: string;
  recipient_id: string;
  excluded_from_kpis: number;
  completed_at: string;
  month_key: string;
}

function mapRow(row: CompletionRow): CompletionRecord {
  return {
    id: row.id,
    listingId: row.listing_id,
    listingCode: row.listing_code,
    listingType: row.listing_type,
    category: row.category,
    ownerId: row.owner_id,
    recipientId: row.recipient_id,
    excludedFromKpis: row.excluded_from_kpis === 1,
    completedAt: row.completed_at,
    monthKey: row.month_key,
  };
}

export class CompletionRepository {
  constructor(private readonly db: DatabaseSync) {}

  findByListingId(listingId: string): CompletionRecord | null {
    const row = this.db
      .prepare('SELECT * FROM completion_records WHERE listing_id = ?')
      .get(listingId) as CompletionRow | undefined;
    return row ? mapRow(row) : null;
  }

  insertIdempotent(input: {
    id: string;
    listingId: string;
    listingCode: string;
    listingType: ListingType;
    category: string;
    ownerId: string;
    recipientId: string;
  }): { record: CompletionRecord; inserted: boolean } {
    const now = new Date().toISOString();
    const monthKey = now.slice(0, 7);
    const result = this.db
      .prepare(
        `INSERT OR IGNORE INTO completion_records (
          id, listing_id, listing_code, listing_type, category,
          owner_id, recipient_id, excluded_from_kpis, completed_at, month_key
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(
        input.id,
        input.listingId,
        input.listingCode,
        input.listingType,
        input.category,
        input.ownerId,
        input.recipientId,
        now,
        monthKey
      );
    const inserted = Number(result.changes) === 1;
    const record = this.findByListingId(input.listingId)!;
    return { record, inserted };
  }

  listValid(): CompletionRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM completion_records WHERE excluded_from_kpis = 0 ORDER BY completed_at DESC')
      .all() as unknown as CompletionRow[];
    return rows.map(mapRow);
  }
}
