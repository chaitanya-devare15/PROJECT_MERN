import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

export type TokenPurpose = 'verify_affiliation' | 'password_reset';

interface VerificationTokenRow {
  id: string;
  user_id: string;
  purpose: TokenPurpose;
  token_hash: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export class TokenRepository {
  constructor(private readonly db: DatabaseSync) {}

  createToken(input: {
    userId: string;
    purpose: TokenPurpose;
    tokenHash: string;
    expiresAtIso: string;
  }): void {
    const now = new Date().toISOString();
    // Invalidate prior unused tokens of same purpose for this user
    this.db
      .prepare(
        'UPDATE verification_tokens SET used_at = ? WHERE user_id = ? AND purpose = ? AND used_at IS NULL'
      )
      .run(now, input.userId, input.purpose);

    this.db
      .prepare(
        `INSERT INTO verification_tokens (id, user_id, purpose, token_hash, expires_at, used_at, created_at)
         VALUES (?, ?, ?, ?, ?, NULL, ?)`
      )
      .run(
        `tok-${crypto.randomUUID()}`,
        input.userId,
        input.purpose,
        input.tokenHash,
        input.expiresAtIso,
        now
      );
  }

  consumeValidToken(
    userId: string,
    purpose: TokenPurpose,
    tokenHash: string
  ): boolean {
    const now = new Date().toISOString();
    const row = this.db
      .prepare(
        `SELECT * FROM verification_tokens
         WHERE user_id = ? AND purpose = ? AND token_hash = ? AND used_at IS NULL AND expires_at > ?
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(userId, purpose, tokenHash, now) as VerificationTokenRow | undefined;

    if (!row) return false;

    const result = this.db
      .prepare('UPDATE verification_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL')
      .run(now, row.id);
    return Number(result.changes) === 1;
  }

  revokeJwt(jti: string, expiresAtIso: string): void {
    this.db
      .prepare('INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)')
      .run(jti, expiresAtIso);
    // Clean expired entries opportunistically
    this.db
      .prepare('DELETE FROM revoked_tokens WHERE expires_at <= ?')
      .run(new Date().toISOString());
  }

  isJwtRevoked(jti: string): boolean {
    const row = this.db
      .prepare('SELECT jti FROM revoked_tokens WHERE jti = ?')
      .get(jti);
    return Boolean(row);
  }
}
