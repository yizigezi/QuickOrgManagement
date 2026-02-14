import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { authenticate } from './middleware/auth.js';
import { pluginAccessGuard } from './middleware/pluginAccess.js';
import { ensureSystemRoles } from './services/permissions.js';
import { loadPlugins } from './services/pluginManager.js';
import { buildApiRouter } from './routes/index.js';
import type { PluginRuntimeState } from './services/pluginManager.js';

async function bootstrap() {
  await connectDb();
  await ensureSystemRoles();

  const app = express();
  app.use(cors());
  app.use(morgan('dev'));
  app.use(express.json());
  app.use(authenticate);
  let pluginState: PluginRuntimeState = { loaded: [], infos: [], webPages: [] };
  app.use(pluginAccessGuard(() => pluginState));

  pluginState = await loadPlugins(app, env.pluginDir);
  app.use('/api', buildApiRouter(pluginState));

  app.get('/api', (_req, res) => {
    res.json({
      name: 'QuickOrgManagement API',
      version: '0.1.0',
      features: ['plugin-support', 'mongodb', 'rbac', 'oauth-google-github', 'members', 'announcements', 'chat']
    });
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ message: 'Internal server error' });
  });

  app.listen(env.port, () => {
    console.log(`Server running on http://localhost:${env.port}`);
    if (pluginState.loaded.length > 0) {
      console.log(`Loaded plugins: ${pluginState.loaded.join(', ')}`);
    }
  });
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
