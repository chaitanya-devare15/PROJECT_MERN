import crypto from 'node:crypto';
import type { DbModels } from '../models/mongoose.js';

export type TokenPurpose = 'verify_affiliation' | 'password_reset';

export class TokenRepository {
  constructor(private readonly models: DbModels) {}

  async createToken(input: {
    userId: string;
    purpose: TokenPurpose;
    tokenHash: string;
    expiresAtIso: string;
  }): Promise<void> {
    const now = new Date().toISOString();
    await this.models.VerificationToken.updateMany(
      { userId: input.userId, purpose: input.purpose, usedAt: null },
      { $set: { usedAt: now } }
    );

    await this.models.VerificationToken.create({
      _id: `tok-${crypto.randomUUID()}`,
      userId: input.userId,
      purpose: input.purpose,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAtIso,
      usedAt: null,
      createdAt: now,
    });
  }

  async consumeValidToken(
    userId: string,
    purpose: TokenPurpose,
    tokenHash: string
  ): Promise<boolean> {
    const now = new Date().toISOString();
    const doc = await this.models.VerificationToken.findOneAndUpdate(
      {
        userId,
        purpose,
        tokenHash,
        usedAt: null,
        expiresAt: { $gt: now },
      },
      { $set: { usedAt: now } },
      { sort: { createdAt: -1 }, returnDocument: 'after' }
    ).lean();
    return Boolean(doc);
  }

  async revokeJwt(jti: string, expiresAtIso: string): Promise<void> {
    await this.models.RevokedToken.updateOne(
      { _id: jti },
      { $setOnInsert: { _id: jti, expiresAt: expiresAtIso } },
      { upsert: true }
    );
    await this.models.RevokedToken.deleteMany({
      expiresAt: { $lte: new Date().toISOString() },
    });
  }

  async isJwtRevoked(jti: string): Promise<boolean> {
    const doc = await this.models.RevokedToken.findById(jti).select('_id').lean();
    return Boolean(doc);
  }
}
