import crypto from 'node:crypto';
import type { DbModels } from '../models/mongoose.js';
import type { CollegeItem } from '../models/types.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class CollegeRepository {
  constructor(private readonly models: DbModels) {}

  async findAllActive(): Promise<CollegeItem[]> {
    const docs = await this.models.College.find({ active: true })
      .sort({ name: 1 })
      .lean();
    return docs.map((d) => ({
      id: d._id,
      name: d.name,
      emailDomain: d.emailDomain,
      active: d.active,
    }));
  }

  async findActiveByName(name: string): Promise<CollegeItem | null> {
    const doc = await this.models.College.findOne({
      name: new RegExp(`^${escapeRegex(name.trim())}$`, 'i'),
      active: true,
    }).lean();
    if (!doc) return null;
    return {
      id: doc._id,
      name: doc.name,
      emailDomain: doc.emailDomain,
      active: doc.active,
    };
  }

  async createExpansionRequest(institutionName: string, requesterEmail?: string) {
    const id = `colreq-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    await this.models.CollegeRequest.create({
      _id: id,
      institutionName: institutionName.trim(),
      requesterEmail: requesterEmail?.trim().toLowerCase() || null,
      status: 'Pending',
      createdAt: now,
    });
    return {
      id,
      institutionName: institutionName.trim(),
      status: 'Pending',
      createdAt: now,
    };
  }
}
