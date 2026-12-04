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

  getOverview = async (_req: Request, res: Response) => {
    const data = await this.adminService.getOverview();
    res.status(200).json({ success: true, data });
  };

  togglePolicy = async (req: Request, res: Response) => {
    const body = req.validatedBody as TogglePolicyBody;
    const preModerationEnabled = await this.adminService.togglePolicy(
      req.user!,
      body.preModerationEnabled
    );
    res.status(200).json({ success: true, data: { preModerationEnabled } });
  };

  listListings = async (req: Request, res: Response) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const listings = await this.adminService.listListings(status);
    res.status(200).json({ success: true, data: { listings } });
  };

  moderateListing = async (req: Request, res: Response) => {
    const body = req.validatedBody as ModerateListingBody;
    const listing = await this.adminService.moderateListing(
      req.user!,
      String(req.params.id),
      body
    );
    res.status(200).json({ success: true, data: { listing } });
  };

  listReports = async (_req: Request, res: Response) => {
    const reports = await this.adminService.listReports();
    res.status(200).json({ success: true, data: { reports } });
  };

  resolveReport = async (req: Request, res: Response) => {
    const body = req.validatedBody as ResolveReportBody;
    const report = await this.adminService.resolveReport(
      req.user!,
      String(req.params.id),
      body
    );
    res.status(200).json({ success: true, data: { report } });
  };

  listUsers = async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const revealEmail = req.query.revealEmail === 'true';
    const users = await this.adminService.listUsers(req.user!, q, revealEmail);
    res.status(200).json({ success: true, data: { users } });
  };

  updateUserStatus = async (req: Request, res: Response) => {
    const body = req.validatedBody as UpdateUserStatusBody;
    const user = await this.adminService.updateUserStatus(
      req.user!,
      String(req.params.id),
      body
    );
    res.status(200).json({ success: true, data: { user } });
  };

  addCategory = async (req: Request, res: Response) => {
    const body = req.validatedBody as CreateCategoryBody;
    const category = await this.adminService.addCategory(req.user!, body.name);
    res.status(201).json({ success: true, data: { category } });
  };

  toggleCategory = async (req: Request, res: Response) => {
    const category = await this.adminService.toggleCategory(
      req.user!,
      String(req.params.id)
    );
    res.status(200).json({ success: true, data: { category } });
  };

  listAuditLogs = async (req: Request, res: Response) => {
    const pageRaw = Number(req.query.page || 1);
    const limitRaw = Number(req.query.limit || 50);
    const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
    const limit =
      Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 100 ? limitRaw : 50;
    const { items, total } = await this.adminService.listAuditLogs(page, limit);
    res.status(200).json({
      success: true,
      data: { auditLogs: items },
      meta: { total, page, limit },
    });
  };
}
