import type { Request, Response } from 'express';
import type { AuthService } from '../services/auth.service.js';
import type {
  DemoSwitchBody,
  ForgotPasswordBody,
  LoginBody,
  RegisterBody,
  ResetPasswordBody,
  VerifyOtpBody,
} from '../validators/auth.validator.js';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response) => {
    const body = req.validatedBody as RegisterBody;
    const result = await this.authService.register(body);
    res.status(201).json({ success: true, data: result });
  };

  login = async (req: Request, res: Response) => {
    const body = req.validatedBody as LoginBody;
    const result = await this.authService.login(body);
    res.status(200).json({ success: true, data: result });
  };

  logout = async (req: Request, res: Response) => {
    const result = await this.authService.logout(req.tokenJti, req.tokenExp);
    res.status(200).json({ success: true, data: result });
  };

  resendOtp = async (req: Request, res: Response) => {
    const result = await this.authService.resendOtp(req.user!.id);
    res.status(200).json({ success: true, data: result });
  };

  verify = async (req: Request, res: Response) => {
    const body = req.validatedBody as VerifyOtpBody;
    const result = await this.authService.verifyAffiliation(req.user!.id, body);
    res.status(200).json({ success: true, data: result });
  };

  forgotPassword = async (req: Request, res: Response) => {
    const body = req.validatedBody as ForgotPasswordBody;
    const result = await this.authService.forgotPassword(body);
    res.status(200).json({ success: true, data: result });
  };

  resetPassword = async (req: Request, res: Response) => {
    const body = req.validatedBody as ResetPasswordBody;
    const result = await this.authService.resetPassword(body);
    res.status(200).json({ success: true, data: result });
  };

  demoSwitch = async (req: Request, res: Response) => {
    const body = req.validatedBody as DemoSwitchBody;
    const result = await this.authService.demoSwitch(body.accountId);
    res.status(200).json({ success: true, data: result });
  };
}
