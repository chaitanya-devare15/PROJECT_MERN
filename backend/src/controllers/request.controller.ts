import type { Request, Response } from 'express';
import type { RequestService } from '../services/request.service.js';
import type { CreateRequestBody } from '../validators/interaction.validator.js';

export class RequestController {
  constructor(private readonly requestService: RequestService) {}

  listMine = (req: Request, res: Response) => {
    const requests = this.requestService.listForUser(req.user!.id);
    res.status(200).json({ success: true, data: { requests } });
  };

  submitForListing = (req: Request, res: Response) => {
    const body = req.validatedBody as CreateRequestBody;
    const request = this.requestService.submit(
      req.user!,
      String(req.params.listingId),
      body
    );
    res.status(201).json({ success: true, data: { request } });
  };

  accept = (req: Request, res: Response) => {
    const result = this.requestService.accept(req.user!, String(req.params.id));
    res.status(200).json({ success: true, data: result });
  };

  reject = (req: Request, res: Response) => {
    const result = this.requestService.reject(req.user!, String(req.params.id));
    res.status(200).json({ success: true, data: result });
  };

  cancel = (req: Request, res: Response) => {
    const result = this.requestService.cancel(req.user!, String(req.params.id));
    res.status(200).json({ success: true, data: result });
  };

  confirmHandover = (req: Request, res: Response) => {
    const result = this.requestService.confirmHandover(req.user!, String(req.params.id));
    res.status(200).json({ success: true, data: result });
  };
}
