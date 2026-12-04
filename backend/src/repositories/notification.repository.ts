import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { InAppNotification } from '../models/types.js';

interface NotificationRow {
  id: string;
  user_id: string;
  title: string;
  body: string;
  listing_id: string | null;
  read: number;
  created_at: string;
}

function mapRow(row: NotificationRow): InAppNotification {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    body: row.body,
    ...(row.listing_id ? { listingId: row.listing_id } : {}),
    read: row.read === 1,
    createdAt: row.created_at,
  };
}

export class NotificationRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(input: {
    userId: string;
    title: string;
    body: string;
    listingId?: string;
  }): InAppNotification {
    const id = `notif-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const createdAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO notifications (id, user_id, title, body, listing_id, read, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?)`
      )
      .run(id, input.userId, input.title, input.body, input.listingId ?? null, createdAt);
    return {
      id,
      userId: input.userId,
      title: input.title,
      body: input.body,
      ...(input.listingId ? { listingId: input.listingId } : {}),
      read: false,
      createdAt,
    };
  }

  listForUser(userId: string): InAppNotification[] {
    const rows = this.db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY rowid DESC')
      .all(userId) as unknown as NotificationRow[];
    return rows.map(mapRow);
  }

  findById(id: string): InAppNotification | null {
    const row = this.db
      .prepare('SELECT * FROM notifications WHERE id = ?')
      .get(id) as NotificationRow | undefined;
    return row ? mapRow(row) : null;
  }

  markRead(id: string, userId: string): InAppNotification | null {
    this.db
      .prepare('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?')
      .run(id, userId);
    return this.findById(id);
  }

  markAllRead(userId: string): number {
    const result = this.db
      .prepare('UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0')
      .run(userId);
    return Number(result.changes);
  }
}
