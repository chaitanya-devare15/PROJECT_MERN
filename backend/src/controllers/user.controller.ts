import type { Request, Response } from 'express';
import type { UserService } from '../services/user.service.js';
import type { UpdateProfileBody } from '../validators/user.validator.js';

export class UserController {
  constructor(private readonly userService: UserService) {}

  getMe = async (req: Request, res: Response) => {
    const user = await this.userService.getMe(req.user!.id);
    res.status(200).json({ success: true, data: { user } });
  };

  updateMe = async (req: Request, res: Response) => {
    const body = req.validatedBody as UpdateProfileBody;
    const user = await this.userService.updateMe(req.user!.id, body);
    res.status(200).json({ success: true, data: { user } });
  };
}
