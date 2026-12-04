import { Router, type Request, type Response } from 'express';
import type { CategoryRepository } from '../repositories/category.repository.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createCategoryRouter(categoryRepo: CategoryRepository): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (req: Request, res: Response) => {
      const includeInactive = req.query.includeInactive === 'true';
      const categories = await categoryRepo.findAll(includeInactive);
      res.status(200).json({ success: true, data: { categories } });
    })
  );

  return router;
}
