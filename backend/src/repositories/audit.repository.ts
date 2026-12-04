import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { AuditLogEntry } from '../models/types.js';
import { formatIstTimestamp } from '../utils/time.js';

interface AuditRow {
  id: string;
  actor_id: string;
  actor_name: string;
  action: string;
  target_type: AuditLogEntry['targetType'];
  target_id: string;
  previous_state: string | null;
  new_state: string | null;
  reason: string;
  timestamp: string;
}

export class AuditRepository {
  constructor(private readonly db: DatabaseSync) {}

  append(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
    const id = `audit-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const timestamp = formatIstTimestamp();
    this.db
      .prepare(
        `INSERT INTO audit_logs (
          id, actor_id, actor_name, action, target_type, target_id,
          previous_state, new_state, reason, timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        entry.actorId,
        entry.actorName,
        entry.action,
        entry.targetType,
        entry.targetId,
        entry.previousState ?? null,
        entry.newState ?? null,
        entry.reason,
        timestamp
      );

    return {
      ...entry,
      id,
      timestamp,
    };
  }

  list(page = 1, limit = 50): { items: AuditLogEntry[]; total: number } {
    const offset = (page - 1) * limit;
    const totalRow = this.db
      .prepare('SELECT COUNT(*) AS count FROM audit_logs')
      .get() as { count: number };
    const rows = this.db
      .prepare(
        'SELECT * FROM audit_logs ORDER BY rowid DESC LIMIT ? OFFSET ?'
      )
      .all(limit, offset) as unknown as AuditRow[];

    return {
      total: totalRow.count,
      items: rows.map((r) => ({
        id: r.id,
        actorId: r.actor_id,
        actorName: r.actor_name,
        action: r.action,
        targetType: r.target_type,
        targetId: r.target_id,
        ...(r.previous_state ? { previousState: r.previous_state } : {}),
        ...(r.new_state ? { newState: r.new_state } : {}),
        reason: r.reason,
        timestamp: r.timestamp,
      })),
    };
  }
}
