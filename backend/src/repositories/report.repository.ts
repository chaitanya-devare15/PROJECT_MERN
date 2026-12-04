import type { DbModels, ReportDoc } from '../models/mongoose.js';
import type { ModerationReport } from '../models/types.js';

function mapDoc(doc: ReportDoc): ModerationReport {
  return {
    id: doc._id,
    listingId: doc.listingId,
    listingCode: doc.listingCode,
    listingTitle: doc.listingTitle,
    reporterId: doc.reporterId,
    reason: doc.reason,
    details: doc.details,
    status: doc.status,
    ...(doc.resolutionNote ? { resolutionNote: doc.resolutionNote } : {}),
    ...(doc.resolvedBy ? { resolvedBy: doc.resolvedBy } : {}),
    createdAt: doc.createdAt,
  };
}

export class ReportRepository {
  constructor(private readonly models: DbModels) {}

  async findById(id: string): Promise<ModerationReport | null> {
    const doc = await this.models.Report.findById(id).lean();
    return doc ? mapDoc(doc) : null;
  }

  async findByListingAndReporter(
    listingId: string,
    reporterId: string
  ): Promise<ModerationReport | null> {
    const doc = await this.models.Report.findOne({ listingId, reporterId }).lean();
    return doc ? mapDoc(doc) : null;
  }

  async findByReporter(reporterId: string): Promise<ModerationReport[]> {
    const docs = await this.models.Report.find({ reporterId })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(mapDoc);
  }

  async findAll(): Promise<ModerationReport[]> {
    const docs = await this.models.Report.find().sort({ createdAt: -1 }).lean();
    return docs.map(mapDoc);
  }

  async create(input: {
    id: string;
    listingId: string;
    listingCode: string;
    listingTitle: string;
    reporterId: string;
    reason: string;
    details: string;
  }): Promise<ModerationReport> {
    const now = new Date().toISOString();
    const doc = await this.models.Report.create({
      _id: input.id,
      listingId: input.listingId,
      listingCode: input.listingCode,
      listingTitle: input.listingTitle,
      reporterId: input.reporterId,
      reason: input.reason,
      details: input.details,
      status: 'Open',
      resolutionNote: null,
      resolvedBy: null,
      createdAt: now,
      updatedAt: now,
    });
    return mapDoc(doc.toObject());
  }

  async resolveIfOpen(
    id: string,
    status: 'Resolved' | 'Dismissed',
    resolutionNote: string,
    resolvedBy: string
  ): Promise<boolean> {
    const doc = await this.models.Report.findOneAndUpdate(
      { _id: id, status: 'Open' },
      {
        $set: {
          status,
          resolutionNote,
          resolvedBy,
          updatedAt: new Date().toISOString(),
        },
      },
      { returnDocument: 'after' }
    ).lean();
    return Boolean(doc);
  }

  async getCounts(): Promise<{ open: number; total: number }> {
    const [total, open] = await Promise.all([
      this.models.Report.countDocuments(),
      this.models.Report.countDocuments({ status: 'Open' }),
    ]);
    return { total, open };
  }
}
