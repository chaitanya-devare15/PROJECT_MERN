import type { ListingType } from '../constants/domain.js';
import type { CompletionRecordDoc, DbModels } from '../models/mongoose.js';
import type { CompletionRecord } from '../models/types.js';

function mapDoc(doc: CompletionRecordDoc): CompletionRecord {
  return {
    id: doc._id,
    listingId: doc.listingId,
    listingCode: doc.listingCode,
    listingType: doc.listingType,
    category: doc.category,
    ownerId: doc.ownerId,
    recipientId: doc.recipientId,
    excludedFromKpis: doc.excludedFromKpis,
    completedAt: doc.completedAt,
    monthKey: doc.monthKey,
  };
}

export class CompletionRepository {
  constructor(private readonly models: DbModels) {}

  async findByListingId(listingId: string): Promise<CompletionRecord | null> {
    const doc = await this.models.CompletionRecord.findOne({ listingId }).lean();
    return doc ? mapDoc(doc) : null;
  }

  async insertIdempotent(input: {
    id: string;
    listingId: string;
    listingCode: string;
    listingType: ListingType;
    category: string;
    ownerId: string;
    recipientId: string;
  }): Promise<{ record: CompletionRecord; inserted: boolean }> {
    const now = new Date().toISOString();
    const monthKey = now.slice(0, 7);

    try {
      const created = await this.models.CompletionRecord.create({
        _id: input.id,
        listingId: input.listingId,
        listingCode: input.listingCode,
        listingType: input.listingType,
        category: input.category,
        ownerId: input.ownerId,
        recipientId: input.recipientId,
        excludedFromKpis: false,
        completedAt: now,
        monthKey,
      });
      return { record: mapDoc(created.toObject()), inserted: true };
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? (err as { code?: number }).code
          : undefined;
      if (code === 11000) {
        const existing = await this.findByListingId(input.listingId);
        if (existing) {
          return { record: existing, inserted: false };
        }
      }
      throw err;
    }
  }

  async listValid(): Promise<CompletionRecord[]> {
    const docs = await this.models.CompletionRecord.find({ excludedFromKpis: false })
      .sort({ completedAt: -1 })
      .lean();
    return docs.map(mapDoc);
  }
}
