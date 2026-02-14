import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { SystemSettingModel } from '../models/systemSetting.js';

export type ProviderName = 'google' | 'github';

type OAuthProvider = {
  authUrl: string;
  tokenUrl: string;
  userUrl: string;
  clientId: string;
  clientSecret: string;
  scope: string;
  mapUser: (data: any) => { providerUserId: string; email: string; displayName: string };
};

type OAuthSettingsSnapshot = {
  googleClientId: string;
  googleClientSecret: string;
  githubClientId: string;
  githubClientSecret: string;
};

type OAuthStatePayload = {
  mode: 'login' | 'link';
  provider: ProviderName;
  redirectAfterLogin?: string;
  linkUserId?: string;
};

const stateCache = new Map<string, OAuthStatePayload>();

const providerMeta = {
  google: {
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    userUrl: 'https://www.googleapis.com/oauth2/v2/userinfo',
    scope: 'openid profile email',
    mapUser: (u: any) => ({
      providerUserId: String(u.id),
      email: String(u.email ?? ''),
      displayName: String(u.name ?? u.email ?? 'Google User')
    })
  },
  github: {
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    userUrl: 'https://api.github.com/user',
    scope: 'read:user user:email',
    mapUser: (u: any) => ({
      providerUserId: String(u.id),
      email: String(u.email ?? ''),
      displayName: String(u.name ?? u.login ?? 'GitHub User')
    })
  }
} as const;

const settingsKeyMap = {
  googleClientId: 'oauth.google.clientId',
  googleClientSecret: 'oauth.google.clientSecret',
  githubClientId: 'oauth.github.clientId',
  githubClientSecret: 'oauth.github.clientSecret'
} as const;

async function getSettingsSnapshot(): Promise<OAuthSettingsSnapshot> {
  const keys = Object.values(settingsKeyMap);
  const docs = await SystemSettingModel.find({ key: { $in: keys } }).lean();
  const valueMap = new Map<string, string>();
  docs.forEach((d) => valueMap.set(d.key, d.value));

  return {
    googleClientId: valueMap.get(settingsKeyMap.googleClientId) ?? env.oauthGoogleClientId,
    googleClientSecret: valueMap.get(settingsKeyMap.googleClientSecret) ?? env.oauthGoogleClientSecret,
    githubClientId: valueMap.get(settingsKeyMap.githubClientId) ?? env.oauthGithubClientId,
    githubClientSecret: valueMap.get(settingsKeyMap.githubClientSecret) ?? env.oauthGithubClientSecret
  };
}

export function isOAuthProviderName(name: string): name is ProviderName {
  return name === 'google' || name === 'github';
}

async function buildProvider(providerName: ProviderName): Promise<OAuthProvider> {
  const settings = await getSettingsSnapshot();
  if (providerName === 'google') {
    return {
      ...providerMeta.google,
      clientId: settings.googleClientId,
      clientSecret: settings.googleClientSecret
    };
  }

  return {
    ...providerMeta.github,
    clientId: settings.githubClientId,
    clientSecret: settings.githubClientSecret
  };
}

function assertProviderConfigured(providerName: ProviderName, provider: OAuthProvider): void {
  if (!provider.clientId || !provider.clientSecret) {
    throw new Error(`OAuth provider ${providerName} is not configured`);
  }
}

export async function makeAuthRedirect(
  providerName: ProviderName,
  redirectAfterLogin?: string,
  mode: 'login' | 'link' = 'login',
  linkUserId?: string
): Promise<string> {
  const provider = await buildProvider(providerName);
  assertProviderConfigured(providerName, provider);

  const state = crypto.randomBytes(16).toString('hex');
  stateCache.set(state, { provider: providerName, redirectAfterLogin, mode, linkUserId });

  const redirectUri = `${env.oauthBaseUrl}/api/auth/oauth/${providerName}/callback`;
  const params = new URLSearchParams({
    client_id: provider.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: provider.scope,
    state
  });
  return `${provider.authUrl}?${params.toString()}`;
}

export function consumeState(state: string): OAuthStatePayload | null {
  const provider = stateCache.get(state) ?? null;
  stateCache.delete(state);
  return provider;
}

export async function exchangeCode(providerName: ProviderName, code: string): Promise<string> {
  const provider = await buildProvider(providerName);
  assertProviderConfigured(providerName, provider);

  const redirectUri = `${env.oauthBaseUrl}/api/auth/oauth/${providerName}/callback`;
  const body = new URLSearchParams({
    client_id: provider.clientId,
    client_secret: provider.clientSecret,
    code,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code'
  });

  const tokenResp = await fetch(provider.tokenUrl, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  const tokenData = await tokenResp.json();
  const accessToken = tokenData.access_token as string | undefined;
  if (!accessToken) throw new Error('OAuth token exchange failed');
  return accessToken;
}

export async function fetchOAuthUser(providerName: ProviderName, accessToken: string) {
  const provider = await buildProvider(providerName);
  const resp = await fetch(provider.userUrl, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' }
  });
  const data = await resp.json();
  return provider.mapUser(data);
}

export async function getOAuthAdminConfig() {
  const settings = await getSettingsSnapshot();
  return {
    google: {
      clientId: settings.googleClientId,
      hasClientSecret: Boolean(settings.googleClientSecret)
    },
    github: {
      clientId: settings.githubClientId,
      hasClientSecret: Boolean(settings.githubClientSecret)
    }
  };
}

async function upsertSetting(key: string, value: string): Promise<void> {
  await SystemSettingModel.updateOne({ key }, { $set: { value } }, { upsert: true });
}

export async function updateOAuthAdminConfig(input: {
  googleClientId?: string;
  googleClientSecret?: string;
  githubClientId?: string;
  githubClientSecret?: string;
}): Promise<void> {
  const tasks: Promise<void>[] = [];

  if (input.googleClientId !== undefined) {
    tasks.push(upsertSetting(settingsKeyMap.googleClientId, input.googleClientId));
  }
  if (input.googleClientSecret !== undefined) {
    tasks.push(upsertSetting(settingsKeyMap.googleClientSecret, input.googleClientSecret));
  }
  if (input.githubClientId !== undefined) {
    tasks.push(upsertSetting(settingsKeyMap.githubClientId, input.githubClientId));
  }
  if (input.githubClientSecret !== undefined) {
    tasks.push(upsertSetting(settingsKeyMap.githubClientSecret, input.githubClientSecret));
  }

  await Promise.all(tasks);
}
