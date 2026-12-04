import crypto from 'node:crypto';
import type { DbModels } from '../models/mongoose.js';
import type { AuditLogEntry } from '../models/types.js';
import { formatIstTimestamp } from '../utils/time.js';

export class AuditRepository {
  constructor(private readonly models: DbModels) {}

  async append(
    entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
  ): Promise<AuditLogEntry> {
    const id = `audit-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const timestamp = formatIstTimestamp();
    await this.models.AuditLog.create({
      _id: id,
      actorId: entry.actorId,
      actorName: entry.actorName,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      previousState: entry.previousState ?? null,
      newState: entry.newState ?? null,
      reason: entry.reason,
      timestamp,
      createdAtMs: Date.now(),
    });
    return { ...entry, id, timestamp };
  }

  async list(
    page = 1,
    limit = 50
  ): Promise<{ items: AuditLogEntry[]; total: number }> {
    const skip = (page - 1) * limit;
    const [total, docs] = await Promise.all([
      this.models.AuditLog.countDocuments(),
      this.models.AuditLog.find()
        .sort({ createdAtMs: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return {
      total,
      items: docs.map((d) => ({
        id: d._id,
        actorId: d.actorId,
        actorName: d.actorName,
        action: d.action,
        targetType: d.targetType,
        targetId: d.targetId,
        ...(d.previousState ? { previousState: d.previousState } : {}),
        ...(d.newState ? { newState: d.newState } : {}),
        reason: d.reason,
        timestamp: d.timestamp,
      })),
    };
  }
}
