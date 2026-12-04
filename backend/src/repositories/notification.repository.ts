import crypto from 'node:crypto';
import type { DbModels, NotificationDoc } from '../models/mongoose.js';
import type { InAppNotification } from '../models/types.js';

function mapDoc(doc: NotificationDoc): InAppNotification {
  return {
    id: doc._id,
    userId: doc.userId,
    title: doc.title,
    body: doc.body,
    ...(doc.listingId ? { listingId: doc.listingId } : {}),
    read: doc.read,
    createdAt: doc.createdAt,
  };
}

export class NotificationRepository {
  constructor(private readonly models: DbModels) {}

  async create(input: {
    userId: string;
    title: string;
    body: string;
    listingId?: string;
  }): Promise<InAppNotification> {
    const id = `notif-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const createdAt = new Date().toISOString();
    const doc = await this.models.Notification.create({
      _id: id,
      userId: input.userId,
      title: input.title,
      body: input.body,
      listingId: input.listingId ?? null,
      read: false,
      createdAt,
    });
    return mapDoc(doc.toObject());
  }

  async listForUser(userId: string): Promise<InAppNotification[]> {
    const docs = await this.models.Notification.find({ userId })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(mapDoc);
  }

  async findById(id: string): Promise<InAppNotification | null> {
    const doc = await this.models.Notification.findById(id).lean();
    return doc ? mapDoc(doc) : null;
  }

  async markRead(id: string, userId: string): Promise<InAppNotification | null> {
    const doc = await this.models.Notification.findOneAndUpdate(
      { _id: id, userId },
      { $set: { read: true } },
      { returnDocument: 'after' }
    ).lean();
    return doc ? mapDoc(doc) : null;
  }

  async markAllRead(userId: string): Promise<number> {
    const res = await this.models.Notification.updateMany(
      { userId, read: false },
      { $set: { read: true } }
    );
    return res.modifiedCount;
  }
}
