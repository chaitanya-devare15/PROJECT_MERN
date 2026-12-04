import type { InteractionStatus, ListingType } from '../constants/domain.js';
import type { DbModels, InteractionRequestDoc } from '../models/mongoose.js';
import type { InteractionRequest } from '../models/types.js';

function mapDoc(doc: InteractionRequestDoc): InteractionRequest {
  return {
    id: doc._id,
    listingId: doc.listingId,
    listingCode: doc.listingCode,
    listingTitle: doc.listingTitle,
    listingType: doc.listingType,
    listingImage: doc.listingImage,
    ownerId: doc.ownerId,
    proposerId: doc.proposerId,
    offeredItem: doc.offeredItem,
    message: doc.message,
    proposedTime: doc.proposedTime,
    handoverSpot: doc.handoverSpot,
    status: doc.status,
    ownerConfirmed: doc.ownerConfirmed,
    proposerConfirmed: doc.proposerConfirmed,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export class RequestRepository {
  constructor(private readonly models: DbModels) {}

  async findById(id: string): Promise<InteractionRequest | null> {
    const doc = await this.models.InteractionRequest.findById(id).lean();
    return doc ? mapDoc(doc) : null;
  }

  async findForUser(userId: string): Promise<InteractionRequest[]> {
    const docs = await this.models.InteractionRequest.find({
      $or: [{ ownerId: userId }, { proposerId: userId }],
    })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(mapDoc);
  }

  async findActiveByListingAndProposer(
    listingId: string,
    proposerId: string
  ): Promise<InteractionRequest | null> {
    const doc = await this.models.InteractionRequest.findOne({
      listingId,
      proposerId,
      status: { $in: ['Requested', 'Accepted'] },
    }).lean();
    return doc ? mapDoc(doc) : null;
  }

  async findOpenByListing(listingId: string): Promise<InteractionRequest[]> {
    const docs = await this.models.InteractionRequest.find({
      listingId,
      status: { $in: ['Requested', 'Accepted'] },
    }).lean();
    return docs.map(mapDoc);
  }

  async create(input: {
    id: string;
    listingId: string;
    listingCode: string;
    listingTitle: string;
    listingType: ListingType;
    listingImage: string;
    ownerId: string;
    proposerId: string;
    offeredItem: string;
    message: string;
    proposedTime: string;
    handoverSpot: string;
  }): Promise<InteractionRequest> {
    const now = new Date().toISOString();
    const doc = await this.models.InteractionRequest.create({
      _id: input.id,
      listingId: input.listingId,
      listingCode: input.listingCode,
      listingTitle: input.listingTitle,
      listingType: input.listingType,
      listingImage: input.listingImage,
      ownerId: input.ownerId,
      proposerId: input.proposerId,
      offeredItem: input.offeredItem,
      message: input.message,
      proposedTime: input.proposedTime,
      handoverSpot: input.handoverSpot,
      status: 'Requested',
      ownerConfirmed: false,
      proposerConfirmed: false,
      createdAt: now,
      updatedAt: now,
    });
    return mapDoc(doc.toObject());
  }

  async acceptRequestAndRejectCompeting(
    requestId: string,
    listingId: string
  ): Promise<InteractionRequest[]> {
    const now = new Date().toISOString();
    const competingDocs = await this.models.InteractionRequest.find({
      listingId,
      _id: { $ne: requestId },
      status: 'Requested',
    }).lean();

    await this.models.InteractionRequest.updateOne(
      { _id: requestId },
      { $set: { status: 'Accepted', updatedAt: now } }
    );

    await this.models.InteractionRequest.updateMany(
      { listingId, _id: { $ne: requestId }, status: 'Requested' },
      { $set: { status: 'Rejected', updatedAt: now } }
    );

    return competingDocs.map(mapDoc);
  }

  async updateStatus(
    id: string,
    status: InteractionStatus
  ): Promise<InteractionRequest | null> {
    const doc = await this.models.InteractionRequest.findByIdAndUpdate(
      id,
      { $set: { status, updatedAt: new Date().toISOString() } },
      { returnDocument: 'after' }
    ).lean();
    return doc ? mapDoc(doc) : null;
  }

  async cancelOpenByListing(listingId: string): Promise<InteractionRequest[]> {
    const open = await this.findOpenByListing(listingId);
    if (open.length === 0) return [];
    await this.models.InteractionRequest.updateMany(
      { listingId, status: { $in: ['Requested', 'Accepted'] } },
      { $set: { status: 'Cancelled', updatedAt: new Date().toISOString() } }
    );
    return open;
  }

  async confirmSide(
    id: string,
    isOwner: boolean
  ): Promise<{ updated: InteractionRequest | null; transitionedToCompleted: boolean }> {
    const now = new Date().toISOString();
    const field = isOwner ? 'ownerConfirmed' : 'proposerConfirmed';
    const doc = await this.models.InteractionRequest.findOneAndUpdate(
      { _id: id, status: 'Accepted' },
      { $set: { [field]: true, updatedAt: now } },
      { returnDocument: 'after' }
    ).lean();

    if (!doc) {
      return { updated: await this.findById(id), transitionedToCompleted: false };
    }

    if (doc.ownerConfirmed && doc.proposerConfirmed) {
      const completedDoc = await this.models.InteractionRequest.findOneAndUpdate(
        {
          _id: id,
          status: 'Accepted',
          ownerConfirmed: true,
          proposerConfirmed: true,
        },
        { $set: { status: 'Completed', updatedAt: new Date().toISOString() } },
        { returnDocument: 'after' }
      ).lean();

      if (completedDoc) {
        return { updated: mapDoc(completedDoc), transitionedToCompleted: true };
      }
      return { updated: await this.findById(id), transitionedToCompleted: false };
    }

    return { updated: mapDoc(doc), transitionedToCompleted: false };
  }
}
