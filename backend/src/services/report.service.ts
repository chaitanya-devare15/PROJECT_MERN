import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { withTransaction } from '../config/database.js';
import type { AccountProfile, ModerationReport } from '../models/types.js';
import type { AuditRepository } from '../repositories/audit.repository.js';
import type { ListingRepository } from '../repositories/listing.repository.js';
import type { ReportRepository } from '../repositories/report.repository.js';
import { conflict, forbidden, notFound } from '../utils/errors.js';
import type { CreateReportBody } from '../validators/interaction.validator.js';

export class ReportService {
  constructor(
    private readonly db: DatabaseSync,
    private readonly reportRepo: ReportRepository,
    private readonly listingRepo: ListingRepository,
    private readonly auditRepo: AuditRepository
  ) {}

  submit(actor: AccountProfile, input: CreateReportBody): ModerationReport {
    const listing = this.listingRepo.findById(input.listingId);
    if (!listing || listing.status === 'Removed') {
      throw notFound('Listing not found.');
    }
    if (listing.ownerId === actor.id) {
      throw forbidden('You cannot report your own listing.');
    }

    const existing = this.reportRepo.findByListingAndReporter(listing.id, actor.id);
    if (existing) {
      throw conflict('You have already submitted a report for this listing.', 'DUPLICATE_REPORT');
    }

    const id = `rep-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;
    return withTransaction(this.db, () => {
      const report = this.reportRepo.create({
        id,
        listingId: listing.id,
        listingCode: listing.code,
        listingTitle: listing.title,
        reporterId: actor.id,
        reason: input.reason,
        details: input.details,
      });

      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'REPORT_SUBMITTED',
        targetType: 'report',
        targetId: report.id,
        newState: 'Open',
        reason: input.reason,
      });

      return report;
    });
  }

  listMine(userId: string): ModerationReport[] {
    return this.reportRepo.findByReporter(userId);
  }
}
