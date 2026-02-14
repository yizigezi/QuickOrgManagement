import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import type { PluginRuntimeState } from '../services/pluginManager.js';

export function buildPluginRouter(pluginState: PluginRuntimeState) {
  const pluginsRouter = Router();

  pluginsRouter.use(requireAuth);

  pluginsRouter.get('/pages', (req, res) => {
    const permissions = new Set(req.permissions ?? []);
    const pages = pluginState.webPages.filter(
      (page) => !page.requiredPermission || permissions.has(page.requiredPermission) || permissions.has('server:manage')
    );
    res.json(pages);
  });

  return pluginsRouter;
}
