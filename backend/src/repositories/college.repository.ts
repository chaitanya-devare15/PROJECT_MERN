import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { CollegeItem } from '../models/types.js';

interface CollegeRow {
  id: string;
  name: string;
  email_domain: string;
  active: number;
}

export class CollegeRepository {
  constructor(private readonly db: DatabaseSync) {}

  findAllActive(): CollegeItem[] {
    const rows = this.db
      .prepare('SELECT id, name, email_domain, active FROM colleges WHERE active = 1 ORDER BY name ASC')
      .all() as unknown as CollegeRow[];
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      emailDomain: r.email_domain,
      active: r.active === 1,
    }));
  }

  findActiveByName(name: string): CollegeItem | null {
    const row = this.db
      .prepare('SELECT id, name, email_domain, active FROM colleges WHERE LOWER(name) = LOWER(?) AND active = 1')
      .get(name.trim()) as CollegeRow | undefined;
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      emailDomain: row.email_domain,
      active: row.active === 1,
    };
  }

  createExpansionRequest(institutionName: string, requesterEmail?: string) {
    const id = `colreq-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO college_requests (id, institution_name, requester_email, status, created_at)
         VALUES (?, ?, ?, 'Pending', ?)`
      )
      .run(id, institutionName.trim(), requesterEmail?.trim().toLowerCase() || null, now);
    return {
      id,
      institutionName: institutionName.trim(),
      status: 'Pending',
      createdAt: now,
    };
  }
}
