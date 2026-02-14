import type { NextFunction, Request, Response } from 'express';
import { verifyToken } from '../services/auth.js';
import { resolvePermissions } from '../services/permissions.js';

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  const bearerToken = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  const queryToken = typeof req.query.access_token === 'string' ? req.query.access_token : '';
  const token = bearerToken || (req.method === 'GET' ? queryToken : '');
  if (!token) return next();
  try {
    req.authUser = verifyToken(token);
    req.permissions = await resolvePermissions(req.authUser.roles);
  } catch {
    req.authUser = undefined;
    req.permissions = [];
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }
  next();
}

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    if (!req.permissions?.includes(permission) && !req.permissions?.includes('server:manage')) {
      res.status(403).json({ message: `Missing permission: ${permission}` });
      return;
    }
    next();
  };
}
