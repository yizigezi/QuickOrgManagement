import type { Express } from 'express';

export interface PluginContext {
  logger: Pick<Console, 'log' | 'error' | 'warn'>;
}

export interface PluginWebPage {
  pluginId?: string;
  id: string;
  title: string;
  path: string;
  renderMode?: 'iframe' | 'react';
  componentModulePath?: string;
  description?: string;
  requiredPermission?: string;
}

export interface AppPlugin {
  name: string;
  webPages?: PluginWebPage[];
  setup: (app: Express, context: PluginContext) => Promise<void> | void;
}

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  description?: string;
  author?: string;
  entry: string;
  permissions?: string[];
  homepage?: string;
}

export interface PluginInfo {
  id: string;
  name: string;
  version: string;
  description?: string;
  author?: string;
  homepage?: string;
  entry: string;
  legacy: boolean;
  permissions: string[];
  webPageCount: number;
}
