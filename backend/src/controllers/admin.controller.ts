import type { Request, Response } from 'express';
import type { AdminService } from '../services/admin.service.js';
import type {
  CreateCategoryBody,
  ModerateListingBody,
  ResolveReportBody,
  TogglePolicyBody,
  UpdateUserStatusBody,
} from '../validators/interaction.validator.js';

export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  getOverview = (_req: Request, res: Response) => {
    const data = this.adminService.getOverview();
    res.status(200).json({ success: true, data });
  };

  togglePolicy = (req: Request, res: Response) => {
    const body = req.validatedBody as TogglePolicyBody;
    const preModerationEnabled = this.adminService.togglePolicy(
      req.user!,
      body.preModerationEnabled
    );
    res.status(200).json({ success: true, data: { preModerationEnabled } });
  };

  listListings = (req: Request, res: Response) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const listings = this.adminService.listListings(status);
    res.status(200).json({ success: true, data: { listings } });
  };

  moderateListing = (req: Request, res: Response) => {
    const body = req.validatedBody as ModerateListingBody;
    const listing = this.adminService.moderateListing(
      req.user!,
      String(req.params.id),
      body
    );
    res.status(200).json({ success: true, data: { listing } });
  };

  listReports = (_req: Request, res: Response) => {
    const reports = this.adminService.listReports();
    res.status(200).json({ success: true, data: { reports } });
  };

  resolveReport = (req: Request, res: Response) => {
    const body = req.validatedBody as ResolveReportBody;
    const report = this.adminService.resolveReport(
      req.user!,
      String(req.params.id),
      body
    );
    res.status(200).json({ success: true, data: { report } });
  };

  listUsers = (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const revealEmail = req.query.revealEmail === 'true';
    const users = this.adminService.listUsers(req.user!, q, revealEmail);
    res.status(200).json({ success: true, data: { users } });
  };

  updateUserStatus = (req: Request, res: Response) => {
    const body = req.validatedBody as UpdateUserStatusBody;
    const user = this.adminService.updateUserStatus(
      req.user!,
      String(req.params.id),
      body
    );
    res.status(200).json({ success: true, data: { user } });
  };

  addCategory = (req: Request, res: Response) => {
    const body = req.validatedBody as CreateCategoryBody;
    const category = this.adminService.addCategory(req.user!, body.name);
    res.status(201).json({ success: true, data: { category } });
  };

  toggleCategory = (req: Request, res: Response) => {
    const category = this.adminService.toggleCategory(
      req.user!,
      String(req.params.id)
    );
    res.status(200).json({ success: true, data: { category } });
  };

  listAuditLogs = (req: Request, res: Response) => {
    const pageRaw = Number(req.query.page || 1);
    const limitRaw = Number(req.query.limit || 50);
    const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
    const limit =
      Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 100 ? limitRaw : 50;
    const { items, total } = this.adminService.listAuditLogs(page, limit);
    res.status(200).json({
      success: true,
      data: { auditLogs: items },
      meta: { total, page, limit },
    });
  };
}
