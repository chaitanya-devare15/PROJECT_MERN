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

  register = (req: Request, res: Response) => {
    const body = req.validatedBody as RegisterBody;
    const result = this.authService.register(body);
    res.status(201).json({ success: true, data: result });
  };

  login = (req: Request, res: Response) => {
    const body = req.validatedBody as LoginBody;
    const result = this.authService.login(body);
    res.status(200).json({ success: true, data: result });
  };

  logout = (req: Request, res: Response) => {
    const result = this.authService.logout(req.tokenJti, req.tokenExp);
    res.status(200).json({ success: true, data: result });
  };

  resendOtp = (req: Request, res: Response) => {
    const result = this.authService.resendOtp(req.user!.id);
    res.status(200).json({ success: true, data: result });
  };

  verify = (req: Request, res: Response) => {
    const body = req.validatedBody as VerifyOtpBody;
    const result = this.authService.verifyAffiliation(req.user!.id, body);
    res.status(200).json({ success: true, data: result });
  };

  forgotPassword = (req: Request, res: Response) => {
    const body = req.validatedBody as ForgotPasswordBody;
    const result = this.authService.forgotPassword(body);
    res.status(200).json({ success: true, data: result });
  };

  resetPassword = (req: Request, res: Response) => {
    const body = req.validatedBody as ResetPasswordBody;
    const result = this.authService.resetPassword(body);
    res.status(200).json({ success: true, data: result });
  };

  demoSwitch = (req: Request, res: Response) => {
    const body = req.validatedBody as DemoSwitchBody;
    const result = this.authService.demoSwitch(body.accountId);
    res.status(200).json({ success: true, data: result });
  };
}
