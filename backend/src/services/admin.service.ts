import type { DatabaseSync } from 'node:sqlite';
import { withTransaction } from '../config/database.js';
import { logger } from '../config/logger.js';
import type {
  AccountProfile,
  AuditLogEntry,
  CategoryItem,
  CompletionRecord,
  Listing,
  ModerationReport,
} from '../models/types.js';
import type { AuditRepository } from '../repositories/audit.repository.js';
import type { CategoryRepository } from '../repositories/category.repository.js';
import type { CompletionRepository } from '../repositories/completion.repository.js';
import type { ListingRepository } from '../repositories/listing.repository.js';
import type { NotificationRepository } from '../repositories/notification.repository.js';
import type { ReportRepository } from '../repositories/report.repository.js';
import type { RequestRepository } from '../repositories/request.repository.js';
import { toAccountProfile, type UserRepository } from '../repositories/user.repository.js';
import { conflict, notFound } from '../utils/errors.js';
import type {
  ModerateListingBody,
  ResolveReportBody,
  UpdateUserStatusBody,
} from '../validators/interaction.validator.js';

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}

export class AdminService {
  constructor(
    private readonly db: DatabaseSync,
    private readonly userRepo: UserRepository,
    private readonly listingRepo: ListingRepository,
    private readonly requestRepo: RequestRepository,
    private readonly reportRepo: ReportRepository,
    private readonly categoryRepo: CategoryRepository,
    private readonly completionRepo: CompletionRepository,
    private readonly notificationRepo: NotificationRepository,
    private readonly auditRepo: AuditRepository
  ) {}

  private notifySafe(userId: string, title: string, body: string, listingId?: string) {
    try {
      this.notificationRepo.create({ userId, title, body, listingId });
    } catch (err) {
      logger.error('Admin notification failed (non-fatal)', {
        userId,
        listingId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  getOverview(): {
    metrics: {
      totalStudents: number;
      verifiedStudents: number;
      verifiedRatePct: number;
      activeListings: number;
      pendingModerationListings: number;
      openReports: number;
      totalReports: number;
      msrrtTotal: number;
      completionsByType: { Sale: number; Exchange: number; Donation: number };
      completionsByCategory: Record<string, number>;
    };
    preModerationEnabled: boolean;
    completions: CompletionRecord[];
  } {
    const studentCounts = this.userRepo.getStudentCounts();
    const listingCounts = this.listingRepo.getStatusCounts();
    const reportCounts = this.reportRepo.getCounts();
    const completions = this.completionRepo.listValid();

    const completionsByType = {
      Sale: completions.filter((c) => c.listingType === 'Sale').length,
      Exchange: completions.filter((c) => c.listingType === 'Exchange').length,
      Donation: completions.filter((c) => c.listingType === 'Donation').length,
    };

    const completionsByCategory: Record<string, number> = {};
    for (const c of completions) {
      const cat = c.category?.trim() || 'Unknown';
      completionsByCategory[cat] = (completionsByCategory[cat] || 0) + 1;
    }

    const verifiedRatePct =
      studentCounts.total > 0
        ? Math.round((studentCounts.verified / studentCounts.total) * 100)
        : 0;

    return {
      metrics: {
        totalStudents: studentCounts.total,
        verifiedStudents: studentCounts.verified,
        verifiedRatePct,
        activeListings: listingCounts.active,
        pendingModerationListings: listingCounts.pendingModeration,
        openReports: reportCounts.open,
        totalReports: reportCounts.total,
        msrrtTotal: completions.length,
        completionsByType,
        completionsByCategory,
      },
      preModerationEnabled: this.listingRepo.getPreModerationEnabled(),
      completions,
    };
  }

  togglePolicy(actor: AccountProfile, preModerationEnabled: boolean): boolean {
    const prev = this.listingRepo.getPreModerationEnabled();
    withTransaction(this.db, () => {
      this.listingRepo.setPreModerationEnabled(preModerationEnabled);
      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'POLICY_TOGGLED',
        targetType: 'policy',
        targetId: 'pre-moderation',
        previousState: prev ? 'Pre-Moderation' : 'Post-Moderation',
        newState: preModerationEnabled ? 'Pre-Moderation' : 'Post-Moderation',
        reason: 'Updated listing publication moderation policy',
      });
    });
    return preModerationEnabled;
  }

  listListings(status?: string): Listing[] {
    return this.listingRepo.findAllForAdmin(status);
  }

  moderateListing(
    actor: AccountProfile,
    listingId: string,
    input: ModerateListingBody
  ): Listing {
    const target = this.listingRepo.findById(listingId);
    if (!target) throw notFound('Listing not found.');

    const updated = withTransaction(this.db, () => {
      const next = this.listingRepo.updateStatus(
        listingId,
        input.decision,
        input.reason
      )!;
      if (input.decision === 'Removed' || input.decision === 'Rejected') {
        this.requestRepo.cancelOpenByListing(listingId);
      }
      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: `LISTING_${input.decision.toUpperCase()}`,
        targetType: 'listing',
        targetId: target.code,
        previousState: target.status,
        newState: input.decision,
        reason: input.reason,
      });
      return next;
    });

    this.notifySafe(
      target.ownerId,
      `Listing ${target.code} ${input.decision.toLowerCase()}`,
      `Moderator decision: ${input.reason}`,
      target.id
    );

    return updated;
  }

  listReports(): ModerationReport[] {
    return this.reportRepo.findAll();
  }

  resolveReport(
    actor: AccountProfile,
    reportId: string,
    input: ResolveReportBody
  ): ModerationReport {
    const target = this.reportRepo.findById(reportId);
    if (!target) throw notFound('Report not found.');
    if (target.status !== 'Open') {
      throw conflict(
        'Resolved or dismissed reports are immutable and cannot be overwritten.',
        'STATE_CONFLICT'
      );
    }

    const updated = withTransaction(this.db, () => {
      const changed = this.reportRepo.resolveIfOpen(
        reportId,
        input.status,
        input.note,
        actor.name
      );
      if (!changed) {
        throw conflict(
          'Resolved or dismissed reports are immutable and cannot be overwritten.',
          'STATE_CONFLICT'
        );
      }
      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: `REPORT_${input.status.toUpperCase()}`,
        targetType: 'report',
        targetId: target.id,
        previousState: 'Open',
        newState: input.status,
        reason: input.note,
      });
      return this.reportRepo.findById(reportId)!;
    });

    this.notifySafe(
      target.reporterId,
      `Report ${input.status.toLowerCase()} for ${target.listingCode}`,
      `Moderator resolution: ${input.note}`,
      target.listingId
    );

    return updated;
  }

  listUsers(
    actor: AccountProfile,
    search?: string,
    revealEmail = false
  ): AccountProfile[] {
    const students = this.userRepo.findAllStudents(search);
    if (revealEmail) {
      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'ADMIN_REVEALED_STUDENT_EMAILS',
        targetType: 'user',
        targetId: search || 'all-students',
        reason: 'Admin viewed unmasked student emails in Users console',
      });
    }
    return students.map((u) => {
      const profile = toAccountProfile(u);
      return revealEmail ? profile : { ...profile, email: maskEmail(profile.email) };
    });
  }

  updateUserStatus(
    actor: AccountProfile,
    userId: string,
    input: UpdateUserStatusBody
  ): AccountProfile {
    const target = this.userRepo.findById(userId);
    if (!target) throw notFound('User not found.');
    if (target.role === 'admin') {
      throw conflict('Admin account status cannot be modified via student queue.');
    }

    const updated = withTransaction(this.db, () => {
      const next = this.userRepo.updateVerificationStatus(
        userId,
        input.status,
        input.status === 'Suspended' ? input.reason : null
      )!;
      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: input.status === 'Suspended' ? 'USER_SUSPENDED' : 'USER_VERIFIED',
        targetType: 'user',
        targetId: target.name,
        previousState: target.verificationStatus,
        newState: input.status,
        reason: input.reason,
      });
      return next;
    });

    this.notifySafe(
      userId,
      `Account status changed to ${input.status}`,
      input.reason
    );

    return toAccountProfile(updated);
  }

  addCategory(actor: AccountProfile, name: string): CategoryItem {
    const existing = this.categoryRepo.findByName(name);
    if (existing) {
      throw conflict('A category with this name already exists.');
    }

    return withTransaction(this.db, () => {
      const created = this.categoryRepo.create(name);
      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'CATEGORY_ADDED',
        targetType: 'category',
        targetId: created.name,
        newState: 'Active',
        reason: 'Approved campus category added',
      });
      return created;
    });
  }

  toggleCategory(actor: AccountProfile, categoryId: string): CategoryItem {
    const target = this.categoryRepo.findById(categoryId);
    if (!target) throw notFound('Category not found.');

    return withTransaction(this.db, () => {
      const next = this.categoryRepo.setActive(categoryId, !target.active)!;
      this.auditRepo.append({
        actorId: actor.id,
        actorName: actor.name,
        action: 'CATEGORY_TOGGLED',
        targetType: 'category',
        targetId: target.name,
        previousState: target.active ? 'Active' : 'Disabled',
        newState: next.active ? 'Active' : 'Disabled',
        reason: 'Admin updated category availability',
      });
      return next;
    });
  }

  listAuditLogs(page = 1, limit = 50): { items: AuditLogEntry[]; total: number } {
    return this.auditRepo.list(page, limit);
  }
}
