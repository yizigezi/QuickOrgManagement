import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { RoleModel } from '../models/role.js';
import type { PluginRuntimeState } from '../services/pluginManager.js';
import { getOAuthAdminConfig, updateOAuthAdminConfig } from '../services/oauth.js';

export function buildAdminRouter(pluginState: PluginRuntimeState) {
  const adminRouter = Router();
  adminRouter.use(requireAuth, requirePermission('server:manage'));

  const oauthUpdateSchema = z
    .object({
      googleClientId: z.string(),
      googleClientSecret: z.string(),
      githubClientId: z.string(),
      githubClientSecret: z.string()
    })
    .partial();

  adminRouter.get('/health', (_req, res) => {
    res.json({ status: 'ok', dbState: mongoose.connection.readyState, timestamp: new Date().toISOString() });
  });

  adminRouter.get('/roles', async (_req, res) => {
    const roles = await RoleModel.find().lean();
    res.json(roles);
  });

  adminRouter.get('/plugins', (_req, res) => {
    res.json({ loaded: pluginState.loaded, infos: pluginState.infos, webPages: pluginState.webPages });
  });

  adminRouter.get('/oauth', async (_req, res) => {
    const config = await getOAuthAdminConfig();
    res.json(config);
  });

  adminRouter.patch('/oauth', async (req, res) => {
    const parsed = oauthUpdateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json(parsed.error.flatten());

    await updateOAuthAdminConfig(parsed.data);
    const config = await getOAuthAdminConfig();
    res.json(config);
  });

  return adminRouter;
}
