import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import type { Express } from 'express';
import type { AppPlugin, PluginInfo, PluginManifest, PluginWebPage } from '../types/plugin.js';

const manifestSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  version: z.string().min(1),
  description: z.string().optional(),
  author: z.string().optional(),
  entry: z.string().min(1),
  permissions: z.array(z.string()).optional(),
  homepage: z.string().optional()
});

export type PluginRuntimeState = {
  loaded: string[];
  infos: PluginInfo[];
  webPages: PluginWebPage[];
};

function normalizePluginPages(pluginId: string, pages: PluginWebPage[]): PluginWebPage[] {
  const normalized: PluginWebPage[] = [];
  for (const page of pages) {
    if (!page.path.startsWith('/')) continue;
    const renderMode = page.renderMode ?? 'iframe';
    if (renderMode === 'react' && (!page.componentModulePath || !page.componentModulePath.startsWith('/'))) {
      continue;
    }
    normalized.push({
      pluginId,
      id: `${pluginId}:${page.id}`,
      title: page.title,
      path: page.path,
      renderMode,
      componentModulePath: page.componentModulePath,
      description: page.description,
      requiredPermission: page.requiredPermission
    });
  }
  return normalized;
}

async function importPluginModule(entryPath: string): Promise<AppPlugin | undefined> {
  const mod = await import(path.resolve(entryPath));
  return mod.default as AppPlugin | undefined;
}

async function loadLegacyPluginFile(app: Express, filePath: string): Promise<{ info: PluginInfo; webPages: PluginWebPage[] } | null> {
  const plugin = await importPluginModule(filePath);
  if (!plugin?.setup || !plugin?.name) return null;

  await plugin.setup(app, { logger: console });
  const pluginId = path.basename(filePath, path.extname(filePath));
  const webPages = normalizePluginPages(pluginId, plugin.webPages ?? []);
  return {
    info: {
      id: pluginId,
      name: plugin.name,
      version: 'legacy',
      description: 'Legacy plugin file (no manifest.json)',
      entry: path.basename(filePath),
      legacy: true,
      permissions: [],
      webPageCount: webPages.length
    },
    webPages
  };
}

async function loadManifestPluginDir(
  app: Express,
  rootDir: string,
  manifest: PluginManifest
): Promise<{ info: PluginInfo; webPages: PluginWebPage[] } | null> {
  const entryPath = path.resolve(rootDir, manifest.entry);
  const plugin = await importPluginModule(entryPath);
  if (!plugin?.setup || !plugin?.name) return null;

  await plugin.setup(app, { logger: console });
  const webPages = normalizePluginPages(manifest.id, plugin.webPages ?? []);
  return {
    info: {
      id: manifest.id,
      name: manifest.name,
      version: manifest.version,
      description: manifest.description,
      author: manifest.author,
      homepage: manifest.homepage,
      entry: manifest.entry,
      legacy: false,
      permissions: manifest.permissions ?? [],
      webPageCount: webPages.length
    },
    webPages
  };
}

export async function loadPlugins(app: Express, pluginDir: string): Promise<PluginRuntimeState> {
  const loaded: string[] = [];
  const infos: PluginInfo[] = [];
  const webPages: PluginWebPage[] = [];

  try {
    const entries = await fs.readdir(pluginDir, { withFileTypes: true });
    for (const entry of entries) {
      try {
        if (entry.isDirectory()) {
          const rootDir = path.resolve(pluginDir, entry.name);
          const manifestPath = path.resolve(rootDir, 'manifest.json');
          const raw = await fs.readFile(manifestPath, 'utf8');
          const manifest = manifestSchema.parse(JSON.parse(raw));
          const loadedPlugin = await loadManifestPluginDir(app, rootDir, manifest);
          if (!loadedPlugin) continue;
          loaded.push(loadedPlugin.info.id);
          infos.push(loadedPlugin.info);
          webPages.push(...loadedPlugin.webPages);
          continue;
        }

        if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.mjs'))) {
          const legacyPath = path.resolve(pluginDir, entry.name);
          const loadedPlugin = await loadLegacyPluginFile(app, legacyPath);
          if (!loadedPlugin) continue;
          loaded.push(loadedPlugin.info.id);
          infos.push(loadedPlugin.info);
          webPages.push(...loadedPlugin.webPages);
        }
      } catch (err) {
        console.warn(`[plugin] failed to load ${entry.name}`, err);
      }
    }
  } catch {
    return { loaded, infos, webPages };
  }

  return { loaded, infos, webPages };
}
