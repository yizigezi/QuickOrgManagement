import type { User } from '../models/user.js';

declare global {
  namespace Express {
    interface Request {
      authUser?: { id: string; orgId: string; roles: string[] };
      dbUser?: User & { _id: unknown };
      permissions?: string[];
    }
  }
}

export {};
