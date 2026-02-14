import { Router } from 'express';
import { authRouter } from './auth.js';
import { oauthRouter } from './oauth.js';
import { membersRouter } from './members.js';
import { announcementsRouter } from './announcements.js';
import { chatRouter } from './chat.js';
import { buildAdminRouter } from './admin.js';
import { buildPluginRouter } from './plugins.js';
import type { PluginRuntimeState } from '../services/pluginManager.js';

export function buildApiRouter(pluginState: PluginRuntimeState) {
  const router = Router();

  router.use('/auth', authRouter);
  router.use('/auth/oauth', oauthRouter);
  router.use('/members', membersRouter);
  router.use('/announcements', announcementsRouter);
  router.use('/chat', chatRouter);
  router.use('/admin', buildAdminRouter(pluginState));
  router.use('/plugins', buildPluginRouter(pluginState));

  return router;
}
