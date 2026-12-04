import type { AccountProfile } from '../models/types.js';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      user?: AccountProfile;
      tokenJti?: string;
      tokenExp?: number;
      validatedBody?: unknown;
      validatedQuery?: unknown;
    }
  }
}

export {};
