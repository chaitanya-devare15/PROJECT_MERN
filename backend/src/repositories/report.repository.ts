import type { DatabaseSync } from 'node:sqlite';
import type { ReportStatus } from '../constants/domain.js';
import type { ModerationReport } from '../models/types.js';

interface ReportRow {
  id: string;
  listing_id: string;
  listing_code: string;
  listing_title: string;
  reporter_id: string;
  reason: string;
  details: string;
  status: ReportStatus;
  resolution_note: string | null;
  resolved_by: string | null;
  created_at: string;
  updated_at: string;
}

function mapRow(row: ReportRow): ModerationReport {
  return {
    id: row.id,
    listingId: row.listing_id,
    listingCode: row.listing_code,
    listingTitle: row.listing_title,
    reporterId: row.reporter_id,
    reason: row.reason,
    details: row.details,
    status: row.status,
    ...(row.resolution_note ? { resolutionNote: row.resolution_note } : {}),
    ...(row.resolved_by ? { resolvedBy: row.resolved_by } : {}),
    createdAt: row.created_at,
  };
}

export class ReportRepository {
  constructor(private readonly db: DatabaseSync) {}

  findById(id: string): ModerationReport | null {
    const row = this.db
      .prepare('SELECT * FROM reports WHERE id = ?')
      .get(id) as ReportRow | undefined;
    return row ? mapRow(row) : null;
  }

  findByListingAndReporter(listingId: string, reporterId: string): ModerationReport | null {
    const row = this.db
      .prepare('SELECT * FROM reports WHERE listing_id = ? AND reporter_id = ?')
      .get(listingId, reporterId) as ReportRow | undefined;
    return row ? mapRow(row) : null;
  }

  findByReporter(reporterId: string): ModerationReport[] {
    const rows = this.db
      .prepare('SELECT * FROM reports WHERE reporter_id = ? ORDER BY rowid DESC')
      .all(reporterId) as unknown as ReportRow[];
    return rows.map(mapRow);
  }

  findAll(): ModerationReport[] {
    const rows = this.db
      .prepare('SELECT * FROM reports ORDER BY rowid DESC')
      .all() as unknown as ReportRow[];
    return rows.map(mapRow);
  }

  create(input: {
    id: string;
    listingId: string;
    listingCode: string;
    listingTitle: string;
    reporterId: string;
    reason: string;
    details: string;
  }): ModerationReport {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO reports (
          id, listing_id, listing_code, listing_title, reporter_id, reason, details,
          status, resolution_note, resolved_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Open', NULL, NULL, ?, ?)`
      )
      .run(
        input.id,
        input.listingId,
        input.listingCode,
        input.listingTitle,
        input.reporterId,
        input.reason,
        input.details,
        now,
        now
      );
    return this.findById(input.id)!;
  }

  resolveIfOpen(
    id: string,
    status: 'Resolved' | 'Dismissed',
    resolutionNote: string,
    resolvedBy: string
  ): boolean {
    const result = this.db
      .prepare(
        `UPDATE reports
         SET status = ?, resolution_note = ?, resolved_by = ?, updated_at = ?
         WHERE id = ? AND status = 'Open'`
      )
      .run(status, resolutionNote, resolvedBy, new Date().toISOString(), id);
    return Number(result.changes) === 1;
  }

  getCounts(): { open: number; total: number } {
    const row = this.db
      .prepare(
        `SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'Open' THEN 1 ELSE 0 END) AS openCount
         FROM reports`
      )
      .get() as { total: number; openCount: number | null };
    return { total: row.total || 0, open: row.openCount || 0 };
  }
}
