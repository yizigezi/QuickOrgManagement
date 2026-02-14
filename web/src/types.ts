export type User = {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
  orgId?: string;
  oauthProviders?: string[];
};

export type Announcement = {
  _id: string;
  title: string;
  content: string;
  publishedAt: string;
  authorId?: { displayName?: string; email?: string };
};

export type ChatMessage = {
  _id: string;
  content: string;
  channel: string;
  senderId?: { displayName?: string; email?: string };
  createdAt: string;
};

export type PluginWebPage = {
  pluginId?: string;
  id: string;
  title: string;
  path: string;
  renderMode?: 'iframe' | 'react';
  componentModulePath?: string;
  description?: string;
  requiredPermission?: string;
};

export type PluginInfo = {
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
};
