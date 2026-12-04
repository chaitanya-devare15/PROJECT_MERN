import { Router, type Request, type RequestHandler, type Response } from 'express';
import type { ListingRepository } from '../repositories/listing.repository.js';
import type { SavedRepository } from '../repositories/saved.repository.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notFound } from '../utils/errors.js';

export function createSavedRouter(
  savedRepo: SavedRepository,
  listingRepo: ListingRepository,
  requireAuth: RequestHandler,
  requireVerifiedStudent: RequestHandler
): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler((req: Request, res: Response) => {
      const savedIds = savedRepo.getSavedIds(req.user!.id);
      const listings = listingRepo
        .findByIds(savedIds)
        .filter((l) => l.status !== 'Removed');
      res.status(200).json({ success: true, data: { savedIds, listings } });
    })
  );

  router.post(
    '/:listingId',
    requireVerifiedStudent,
    asyncHandler((req: Request, res: Response) => {
      const listingId = String(req.params.listingId);
      const listing = listingRepo.findById(listingId);
      if (!listing || listing.status === 'Removed') {
        throw notFound('Listing not found.');
      }
      savedRepo.save(req.user!.id, listingId);
      const savedIds = savedRepo.getSavedIds(req.user!.id);
      res.status(200).json({ success: true, data: { saved: true, savedIds } });
    })
  );

  router.delete(
    '/:listingId',
    requireVerifiedStudent,
    asyncHandler((req: Request, res: Response) => {
      const listingId = String(req.params.listingId);
      savedRepo.unsave(req.user!.id, listingId);
      const savedIds = savedRepo.getSavedIds(req.user!.id);
      res.status(200).json({ success: true, data: { saved: false, savedIds } });
    })
  );

  return router;
}
