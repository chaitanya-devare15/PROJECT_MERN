import type { Request, Response } from 'express';
import type { RequestService } from '../services/request.service.js';
import type { CreateRequestBody } from '../validators/interaction.validator.js';

export class RequestController {
  constructor(private readonly requestService: RequestService) {}

  listMine = async (req: Request, res: Response) => {
    const requests = await this.requestService.listForUser(req.user!.id);
    res.status(200).json({ success: true, data: { requests } });
  };

  submitForListing = async (req: Request, res: Response) => {
    const body = req.validatedBody as CreateRequestBody;
    const request = await this.requestService.submit(
      req.user!,
      String(req.params.listingId),
      body
    );
    res.status(201).json({ success: true, data: { request } });
  };

  accept = async (req: Request, res: Response) => {
    const result = await this.requestService.accept(req.user!, String(req.params.id));
    res.status(200).json({ success: true, data: result });
  };

  reject = async (req: Request, res: Response) => {
    const result = await this.requestService.reject(req.user!, String(req.params.id));
    res.status(200).json({ success: true, data: result });
  };

  cancel = async (req: Request, res: Response) => {
    const result = await this.requestService.cancel(req.user!, String(req.params.id));
    res.status(200).json({ success: true, data: result });
  };

  confirmHandover = async (req: Request, res: Response) => {
    const result = await this.requestService.confirmHandover(
      req.user!,
      String(req.params.id)
    );
    res.status(200).json({ success: true, data: result });
  };
}
