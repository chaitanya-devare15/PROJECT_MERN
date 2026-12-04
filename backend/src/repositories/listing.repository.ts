import type {
  ListingCondition,
  ListingStatus,
  ListingType,
} from '../constants/domain.js';
import type { DbModels, ListingDoc } from '../models/mongoose.js';
import type { Listing } from '../models/types.js';
import { formatRelativeTime } from '../utils/time.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function mapDocToListing(doc: ListingDoc): Listing {
  return {
    id: doc._id,
    code: doc.code,
    title: doc.title,
    category: doc.category,
    postedAgo: formatRelativeTime(doc.createdAtMs),
    createdAt: doc.createdAtMs,
    updatedAt: doc.updatedAt,
    type: doc.type,
    status: doc.status,
    ...(doc.priceInr !== null && doc.priceInr !== undefined
      ? { priceInr: doc.priceInr }
      : {}),
    exchangeFor: doc.exchangeFor,
    condition: doc.condition,
    campusScope: doc.campusScope,
    notes: doc.notes,
    imageUrl: doc.imageUrl,
    imageAlt: doc.imageAlt,
    ownerId: doc.ownerId,
    handoverSpot: doc.handoverSpot,
    handoverGuidance: doc.handoverGuidance,
    ...(doc.moderationReason ? { moderationReason: doc.moderationReason } : {}),
  };
}

export class ListingRepository {
  constructor(private readonly models: DbModels) {}

  async findById(id: string): Promise<Listing | null> {
    const doc = await this.models.Listing.findById(id).lean();
    return doc ? mapDocToListing(doc) : null;
  }

  async findByIds(ids: string[]): Promise<Listing[]> {
    if (ids.length === 0) return [];
    const docs = await this.models.Listing.find({ _id: { $in: ids } })
      .sort({ createdAtMs: -1 })
      .lean();
    return docs.map(mapDocToListing);
  }

  async findCampusPublic(college: string): Promise<Listing[]> {
    const docs = await this.models.Listing.find({
      status: { $in: ['Active', 'Reserved', 'Completed'] },
      campusScope: new RegExp(escapeRegex(college), 'i'),
    })
      .sort({ createdAtMs: -1, _id: 1 })
      .lean();
    return docs.map(mapDocToListing);
  }

  async findByOwner(ownerId: string): Promise<Listing[]> {
    const docs = await this.models.Listing.find({
      ownerId,
      status: { $ne: 'Removed' },
    })
      .sort({ createdAtMs: -1, _id: 1 })
      .lean();
    return docs.map(mapDocToListing);
  }

  async findAllForAdmin(status?: string): Promise<Listing[]> {
    const filter: Record<string, unknown> = status ? { status } : {};
    const docs = await this.models.Listing.find(filter)
      .sort({ createdAtMs: -1 })
      .lean();
    return docs.map(mapDocToListing);
  }

  async getPreModerationEnabled(): Promise<boolean> {
    const doc = await this.models.AppPolicy.findById('pre_moderation_enabled').lean();
    return doc?.value === 'true';
  }

  async setPreModerationEnabled(enabled: boolean): Promise<void> {
    await this.models.AppPolicy.updateOne(
      { _id: 'pre_moderation_enabled' },
      {
        $set: {
          value: enabled ? 'true' : 'false',
          updatedAt: new Date().toISOString(),
        },
      },
      { upsert: true }
    );
  }

  async create(input: {
    id: string;
    code: string;
    title: string;
    category: string;
    type: ListingType;
    status: ListingStatus;
    priceInr: number | null;
    exchangeFor: string;
    condition: ListingCondition;
    campusScope: string;
    notes: string;
    imageUrl: string;
    imageAlt: string;
    ownerId: string;
    handoverSpot: string;
    handoverGuidance: string;
  }): Promise<Listing> {
    const createdAtMs = Date.now();
    const updatedAt = new Date().toISOString();
    const doc = await this.models.Listing.create({
      _id: input.id,
      code: input.code,
      title: input.title,
      category: input.category,
      type: input.type,
      status: input.status,
      priceInr: input.priceInr,
      exchangeFor: input.exchangeFor,
      condition: input.condition,
      campusScope: input.campusScope,
      notes: input.notes,
      imageUrl: input.imageUrl,
      imageAlt: input.imageAlt,
      ownerId: input.ownerId,
      handoverSpot: input.handoverSpot,
      handoverGuidance: input.handoverGuidance,
      moderationReason: null,
      createdAtMs,
      updatedAt,
    });
    return mapDocToListing(doc.toObject());
  }

  async update(
    id: string,
    updates: {
      title: string;
      category: string;
      type: ListingType;
      status: ListingStatus;
      priceInr: number | null;
      exchangeFor: string;
      condition: ListingCondition;
      notes: string;
      imageUrl: string;
      imageAlt: string;
      handoverSpot: string;
      handoverGuidance: string;
    }
  ): Promise<Listing | null> {
    const doc = await this.models.Listing.findByIdAndUpdate(
      id,
      {
        $set: {
          ...updates,
          updatedAt: new Date().toISOString(),
        },
      },
      { returnDocument: 'after' }
    ).lean();
    return doc ? mapDocToListing(doc) : null;
  }

  async updateStatus(
    id: string,
    status: ListingStatus,
    moderationReason?: string | null
  ): Promise<Listing | null> {
    const updateFields: Record<string, unknown> = {
      status,
      updatedAt: new Date().toISOString(),
    };
    if (moderationReason !== undefined) {
      updateFields.moderationReason = moderationReason;
    }
    const doc = await this.models.Listing.findByIdAndUpdate(
      id,
      { $set: updateFields },
      { returnDocument: 'after' }
    ).lean();
    return doc ? mapDocToListing(doc) : null;
  }

  async reserveIfActive(id: string): Promise<boolean> {
    const doc = await this.models.Listing.findOneAndUpdate(
      { _id: id, status: 'Active' },
      { $set: { status: 'Reserved', updatedAt: new Date().toISOString() } },
      { returnDocument: 'after' }
    ).lean();
    return Boolean(doc);
  }

  async getStatusCounts(): Promise<{ active: number; pendingModeration: number }> {
    const [active, pendingModeration] = await Promise.all([
      this.models.Listing.countDocuments({ status: 'Active' }),
      this.models.Listing.countDocuments({ status: 'Pending Moderation' }),
    ]);
    return { active, pendingModeration };
  }
}
