import type { Request, Response } from 'express';
import type { ListingService } from '../services/listing.service.js';
import type {
  CreateOrUpdateListingBody,
  ListListingsQuery,
} from '../validators/listing.validator.js';

export class ListingController {
  constructor(private readonly listingService: ListingService) {}

  list = async (req: Request, res: Response) => {
    const query = req.validatedQuery as ListListingsQuery;
    const result = await this.listingService.list(req.user, query);
    res.status(200).json({
      success: true,
      data: {
        listings: result.listings,
        policy: { preModerationEnabled: result.preModerationEnabled },
      },
      meta: result.meta,
    });
  };

  getById = async (req: Request, res: Response) => {
    const result = await this.listingService.getById(String(req.params.id), req.user);
    res.status(200).json({ success: true, data: result });
  };

  create = async (req: Request, res: Response) => {
    const body = req.validatedBody as CreateOrUpdateListingBody;
    const listing = await this.listingService.create(req.user!, body);
    res.status(201).json({ success: true, data: { listing } });
  };

  update = async (req: Request, res: Response) => {
    const body = req.validatedBody as CreateOrUpdateListingBody;
    const listing = await this.listingService.update(
      req.user!,
      String(req.params.id),
      body
    );
    res.status(200).json({ success: true, data: { listing } });
  };

  publishDraft = async (req: Request, res: Response) => {
    const listing = await this.listingService.publishDraft(
      req.user!,
      String(req.params.id)
    );
    res.status(200).json({ success: true, data: { listing } });
  };

  remove = async (req: Request, res: Response) => {
    const listing = await this.listingService.remove(
      req.user!,
      String(req.params.id)
    );
    res.status(200).json({ success: true, data: { listing } });
  };
}
