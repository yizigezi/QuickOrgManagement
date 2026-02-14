import dotenv from 'dotenv';

dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing env var: ${name}`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 3000),
  mongoUri: required('MONGODB_URI', 'mongodb://127.0.0.1:27017/quick_org_management'),
  jwtSecret: required('JWT_SECRET', 'please_change_this_secret'),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  pluginDir: process.env.PLUGIN_DIR ?? './plugins',
  oauthBaseUrl: process.env.OAUTH_BASE_URL ?? 'http://localhost:3000',
  oauthGoogleClientId: process.env.OAUTH_GOOGLE_CLIENT_ID ?? '',
  oauthGoogleClientSecret: process.env.OAUTH_GOOGLE_CLIENT_SECRET ?? '',
  oauthGithubClientId: process.env.OAUTH_GITHUB_CLIENT_ID ?? '',
  oauthGithubClientSecret: process.env.OAUTH_GITHUB_CLIENT_SECRET ?? ''
};

if (env.jwtSecret === 'please_change_this_secret') {
  throw new Error('Unsafe JWT_SECRET detected. Set a strong JWT_SECRET in .env before starting the server.');
}
