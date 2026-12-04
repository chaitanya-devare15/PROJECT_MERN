import type { Request, Response } from 'express';
import type { ListingService } from '../services/listing.service.js';
import type {
  CreateOrUpdateListingBody,
  ListListingsQuery,
} from '../validators/listing.validator.js';

export class ListingController {
  constructor(private readonly listingService: ListingService) {}

  list = (req: Request, res: Response) => {
    const query = req.validatedQuery as ListListingsQuery;
    const result = this.listingService.list(req.user, query);
    res.status(200).json({
      success: true,
      data: {
        listings: result.listings,
        policy: { preModerationEnabled: result.preModerationEnabled },
      },
      meta: result.meta,
    });
  };

  getById = (req: Request, res: Response) => {
    const result = this.listingService.getById(String(req.params.id), req.user);
    res.status(200).json({ success: true, data: result });
  };

  create = (req: Request, res: Response) => {
    const body = req.validatedBody as CreateOrUpdateListingBody;
    const listing = this.listingService.create(req.user!, body);
    res.status(201).json({ success: true, data: { listing } });
  };

  update = (req: Request, res: Response) => {
    const body = req.validatedBody as CreateOrUpdateListingBody;
    const listing = this.listingService.update(req.user!, String(req.params.id), body);
    res.status(200).json({ success: true, data: { listing } });
  };

  publishDraft = (req: Request, res: Response) => {
    const listing = this.listingService.publishDraft(req.user!, String(req.params.id));
    res.status(200).json({ success: true, data: { listing } });
  };

  remove = (req: Request, res: Response) => {
    const listing = this.listingService.remove(req.user!, String(req.params.id));
    res.status(200).json({ success: true, data: { listing } });
  };
}
