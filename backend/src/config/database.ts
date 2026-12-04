import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type DbClient = DatabaseSync;

const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS colleges (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  email_domain TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS college_requests (
  id TEXT PRIMARY KEY,
  institution_name TEXT NOT NULL,
  requester_email TEXT,
  status TEXT NOT NULL DEFAULT 'Pending',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  college TEXT NOT NULL,
  department TEXT NOT NULL,
  hostel TEXT NOT NULL,
  swaps_count INTEGER NOT NULL DEFAULT 0,
  role TEXT NOT NULL CHECK (role IN ('student', 'admin')),
  verification_status TEXT NOT NULL CHECK (verification_status IN ('Pending', 'Verified', 'Suspended')),
  suspension_reason TEXT,
  avatar_url TEXT,
  initials TEXT NOT NULL,
  show_department INTEGER NOT NULL DEFAULT 1,
  show_hostel INTEGER NOT NULL DEFAULT 1,
  allow_handover_contact INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_college_role ON users(college, role);

CREATE TABLE IF NOT EXISTS verification_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('verify_affiliation', 'password_reset')),
  token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_vtokens_user_purpose ON verification_tokens(user_id, purpose);

CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti TEXT PRIMARY KEY,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_policies (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS listings (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('Sale', 'Exchange', 'Donation')),
  status TEXT NOT NULL CHECK (status IN ('Draft', 'Pending Moderation', 'Active', 'Reserved', 'Completed', 'Rejected', 'Removed')),
  price_inr INTEGER CHECK (price_inr IS NULL OR price_inr > 0),
  exchange_for TEXT NOT NULL,
  condition TEXT NOT NULL CHECK (condition IN ('Like New', 'Good · Clean', 'Well Used')),
  campus_scope TEXT NOT NULL,
  notes TEXT NOT NULL,
  image_url TEXT NOT NULL,
  image_alt TEXT NOT NULL,
  owner_id TEXT NOT NULL REFERENCES users(id),
  handover_spot TEXT NOT NULL,
  handover_guidance TEXT NOT NULL,
  moderation_reason TEXT,
  created_at_ms INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_listings_campus_status ON listings(campus_scope, status, created_at_ms DESC);
CREATE INDEX IF NOT EXISTS idx_listings_owner ON listings(owner_id, status);

CREATE TABLE IF NOT EXISTS saved_listings (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, listing_id)
);

CREATE TABLE IF NOT EXISTS interaction_requests (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  listing_code TEXT NOT NULL,
  listing_title TEXT NOT NULL,
  listing_type TEXT NOT NULL CHECK (listing_type IN ('Sale', 'Exchange', 'Donation')),
  listing_image TEXT NOT NULL,
  owner_id TEXT NOT NULL REFERENCES users(id),
  proposer_id TEXT NOT NULL REFERENCES users(id),
  offered_item TEXT NOT NULL,
  message TEXT NOT NULL,
  proposed_time TEXT NOT NULL,
  handover_spot TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Requested', 'Accepted', 'Rejected', 'Cancelled', 'Completed')),
  owner_confirmed INTEGER NOT NULL DEFAULT 0,
  proposer_confirmed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_requests_listing_status ON interaction_requests(listing_id, status);
CREATE INDEX IF NOT EXISTS idx_requests_participants ON interaction_requests(owner_id, proposer_id);

CREATE TABLE IF NOT EXISTS completion_records (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL UNIQUE REFERENCES listings(id),
  listing_code TEXT NOT NULL,
  listing_type TEXT NOT NULL CHECK (listing_type IN ('Sale', 'Exchange', 'Donation')),
  category TEXT NOT NULL,
  owner_id TEXT NOT NULL REFERENCES users(id),
  recipient_id TEXT NOT NULL REFERENCES users(id),
  excluded_from_kpis INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT NOT NULL,
  month_key TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  listing_id TEXT,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, read, created_at DESC);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  listing_code TEXT NOT NULL,
  listing_title TEXT NOT NULL,
  reporter_id TEXT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('Open', 'Resolved', 'Dismissed')),
  resolution_note TEXT,
  resolved_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (listing_id, reporter_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('listing', 'user', 'report', 'category', 'policy', 'auth')),
  target_id TEXT NOT NULL,
  previous_state TEXT,
  new_state TEXT,
  reason TEXT NOT NULL,
  timestamp TEXT NOT NULL
);

CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'Audit logs are append-only and cannot be modified');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'Audit logs are append-only and cannot be deleted');
END;
`;

export function createDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA_SQL);
  return db;
}

export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors if connection already closed
    }
    throw err;
  }
}
