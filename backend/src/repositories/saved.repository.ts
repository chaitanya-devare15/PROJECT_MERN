import type { DbModels } from '../models/mongoose.js';

export class SavedRepository {
  constructor(private readonly models: DbModels) {}

  async getSavedIds(userId: string): Promise<string[]> {
    const docs = await this.models.SavedListing.find({ userId })
      .sort({ createdAt: -1 })
      .select('listingId')
      .lean();
    return docs.map((d) => d.listingId);
  }

  async save(userId: string, listingId: string): Promise<void> {
    await this.models.SavedListing.updateOne(
      { userId, listingId },
      {
        $setOnInsert: {
          _id: `${userId}:${listingId}`,
          userId,
          listingId,
          createdAt: new Date().toISOString(),
        },
      },
      { upsert: true }
    );
  }

  async unsave(userId: string, listingId: string): Promise<void> {
    await this.models.SavedListing.deleteOne({ userId, listingId });
  }
}
