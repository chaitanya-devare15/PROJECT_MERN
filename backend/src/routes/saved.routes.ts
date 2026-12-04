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
    asyncHandler(async (req: Request, res: Response) => {
      const savedIds = await savedRepo.getSavedIds(req.user!.id);
      const listings = (await listingRepo.findByIds(savedIds)).filter(
        (l) => l.status !== 'Removed'
      );
      res.status(200).json({ success: true, data: { savedIds, listings } });
    })
  );

  router.post(
    '/:listingId',
    requireVerifiedStudent,
    asyncHandler(async (req: Request, res: Response) => {
      const listingId = String(req.params.listingId);
      const listing = await listingRepo.findById(listingId);
      if (!listing || listing.status === 'Removed') {
        throw notFound('Listing not found.');
      }
      await savedRepo.save(req.user!.id, listingId);
      const savedIds = await savedRepo.getSavedIds(req.user!.id);
      res.status(200).json({ success: true, data: { saved: true, savedIds } });
    })
  );

  router.delete(
    '/:listingId',
    requireVerifiedStudent,
    asyncHandler(async (req: Request, res: Response) => {
      const listingId = String(req.params.listingId);
      await savedRepo.unsave(req.user!.id, listingId);
      const savedIds = await savedRepo.getSavedIds(req.user!.id);
      res.status(200).json({ success: true, data: { saved: false, savedIds } });
    })
  );

  return router;
}
