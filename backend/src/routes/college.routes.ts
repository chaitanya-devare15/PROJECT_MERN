import { Router, type Request, type Response } from 'express';
import { validateBody } from '../middlewares/validate.middleware.js';
import type { CollegeRepository } from '../repositories/college.repository.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  type CollegeRequestBody,
  validateCollegeRequest,
} from '../validators/user.validator.js';

export function createCollegeRouter(collegeRepo: CollegeRepository): Router {
  const router = Router();

  router.get(
    '/',
    asyncHandler(async (_req: Request, res: Response) => {
      const colleges = await collegeRepo.findAllActive();
      res.status(200).json({ success: true, data: { colleges } });
    })
  );

  router.post(
    '/requests',
    validateBody(validateCollegeRequest),
    asyncHandler(async (req: Request, res: Response) => {
      const body = req.validatedBody as CollegeRequestBody;
      const created = await collegeRepo.createExpansionRequest(
        body.institutionName,
        body.email
      );
      res.status(201).json({ success: true, data: created });
    })
  );

  return router;
}
