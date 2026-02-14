import type { NextFunction, Request, Response } from 'express';
import type { PluginRuntimeState } from '../services/pluginManager.js';

function normalizePath(p: string): string {
  if (!p) return '/';
  return p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p;
}

function hasPermission(req: Request, permission?: string): boolean {
  if (!permission) return true;
  const perms = new Set(req.permissions ?? []);
  return perms.has(permission) || perms.has('server:manage');
}

function deny(req: Request, res: Response, status: 401 | 403, message: string): void {
  if (req.path.startsWith('/api/')) {
    res.status(status).json({ message });
    return;
  }
  res.status(status).type('text/plain').send(message);
}

export function pluginAccessGuard(getPluginState: () => PluginRuntimeState) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const reqPath = normalizePath(req.path);
    const pluginState = getPluginState();

    const matchedPage = pluginState.webPages.find((page) => {
      const pagePath = normalizePath(page.path);
      const modulePath = page.componentModulePath ? normalizePath(page.componentModulePath) : null;
      return reqPath === pagePath || reqPath === modulePath;
    });

    if (!matchedPage) {
      next();
      return;
    }

    if (!req.authUser) {
      deny(req, res, 401, 'Unauthorized plugin access');
      return;
    }

    if (!hasPermission(req, matchedPage.requiredPermission)) {
      deny(req, res, 403, `Missing permission: ${matchedPage.requiredPermission}`);
      return;
    }

    next();
  };
}
