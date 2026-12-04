import type { DatabaseSync } from 'node:sqlite';

export class SavedRepository {
  constructor(private readonly db: DatabaseSync) {}

  getSavedIds(userId: string): string[] {
    const rows = this.db
      .prepare('SELECT listing_id FROM saved_listings WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as Array<{ listing_id: string }>;
    return rows.map((r) => r.listing_id);
  }

  save(userId: string, listingId: string): void {
    this.db
      .prepare(
        'INSERT OR IGNORE INTO saved_listings (user_id, listing_id, created_at) VALUES (?, ?, ?)'
      )
      .run(userId, listingId, new Date().toISOString());
  }

  unsave(userId: string, listingId: string): void {
    this.db
      .prepare('DELETE FROM saved_listings WHERE user_id = ? AND listing_id = ?')
      .run(userId, listingId);
  }
}
