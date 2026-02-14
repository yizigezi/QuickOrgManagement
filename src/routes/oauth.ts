import { Router } from 'express';
import { nanoid } from 'nanoid';
import { env } from '../config/env.js';
import { OrganizationModel } from '../models/organization.js';
import { UserModel } from '../models/user.js';
import { requireAuth } from '../middleware/auth.js';
import { oauthStartRateLimit } from '../middleware/rateLimit.js';
import { hashPassword, signToken } from '../services/auth.js';
import { consumeState, exchangeCode, fetchOAuthUser, isOAuthProviderName, makeAuthRedirect } from '../services/oauth.js';
import { setAuthCookie } from '../services/session.js';

export const oauthRouter = Router();

function sanitizeRedirect(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    const allowedOrigins = new Set([...env.corsOrigins, env.frontendOrigin]);
    if (!allowedOrigins.has(url.origin)) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

oauthRouter.get('/:provider/start', oauthStartRateLimit, async (req, res) => {
  const provider = req.params.provider;
  if (!isOAuthProviderName(provider)) return res.status(404).json({ message: 'Unsupported provider' });
  try {
    const redirect = sanitizeRedirect(typeof req.query.redirect === 'string' ? req.query.redirect : undefined);
    const url = await makeAuthRedirect(provider, redirect);
    res.json({ url });
  } catch (error) {
    res.status(400).json({ message: (error as Error).message });
  }
});

oauthRouter.get('/:provider/link/start', oauthStartRateLimit, requireAuth, async (req, res) => {
  const provider = req.params.provider;
  if (!isOAuthProviderName(provider)) return res.status(404).json({ message: 'Unsupported provider' });
  try {
    const redirect = sanitizeRedirect(typeof req.query.redirect === 'string' ? req.query.redirect : undefined);
    const url = await makeAuthRedirect(provider, redirect, 'link', req.authUser!.id);
    res.json({ url });
  } catch (error) {
    res.status(400).json({ message: (error as Error).message });
  }
});

oauthRouter.delete('/:provider/link', requireAuth, async (req, res) => {
  const provider = req.params.provider;
  if (!isOAuthProviderName(provider)) return res.status(404).json({ message: 'Unsupported provider' });

  const user = await UserModel.findById(req.authUser!.id);
  if (!user) return res.status(404).json({ message: 'User not found' });

  const before = user.oauthIdentities.length;
  user.oauthIdentities.pull({ provider });
  if (before === user.oauthIdentities.length) {
    return res.status(404).json({ message: 'OAuth provider not linked' });
  }

  await user.save();
  res.json({ message: 'OAuth unlinked', provider });
});

oauthRouter.get('/:provider/callback', async (req, res) => {
  const code = String(req.query.code ?? '');
  const state = String(req.query.state ?? '');
  const oauthState = consumeState(state);
  if (!oauthState || oauthState.provider !== req.params.provider) {
    return res.status(400).json({ message: 'Invalid OAuth state' });
  }
  const provider = oauthState.provider;

  const token = await exchangeCode(provider, code);
  const oauthUser = await fetchOAuthUser(provider, token);

  const existingIdentityUser = await UserModel.findOne({
    oauthIdentities: { $elemMatch: { provider, providerUserId: oauthUser.providerUserId } }
  });

  if (oauthState.mode === 'link') {
    if (!oauthState.linkUserId) return res.status(400).json({ message: 'Invalid link state' });
    const targetUser = await UserModel.findById(oauthState.linkUserId);
    if (!targetUser) return res.status(404).json({ message: 'User not found for linking' });

    if (existingIdentityUser && String(existingIdentityUser._id) !== String(targetUser._id)) {
      if (oauthState.redirectAfterLogin) {
        const redirectUrl = new URL(oauthState.redirectAfterLogin);
        redirectUrl.searchParams.set('oauth_link', 'error');
        redirectUrl.searchParams.set('oauth_provider', provider);
        redirectUrl.searchParams.set('oauth_message', '该OAuth账号已绑定到其他用户');
        return res.redirect(302, redirectUrl.toString());
      }
      return res.status(409).json({ message: 'OAuth identity already linked to another user' });
    }

    const existsOnUser = targetUser.oauthIdentities.some(
      (id) => id.provider === provider && id.providerUserId === oauthUser.providerUserId
    );
    if (!existsOnUser) {
      targetUser.oauthIdentities.push({ provider, providerUserId: oauthUser.providerUserId });
      await targetUser.save();
    }

    if (oauthState.redirectAfterLogin) {
      const redirectUrl = new URL(oauthState.redirectAfterLogin);
      redirectUrl.searchParams.set('oauth_link', 'success');
      redirectUrl.searchParams.set('oauth_provider', provider);
      return res.redirect(302, redirectUrl.toString());
    }
    return res.json({ message: 'OAuth linked', provider });
  }

  let user = existingIdentityUser;
  if (!user) {
    const org = await OrganizationModel.create({ name: `${oauthUser.displayName}-${nanoid(6)}-org`, description: '' });
    user = await UserModel.create({
      email: oauthUser.email || `${provider}_${oauthUser.providerUserId}@local.invalid`,
      passwordHash: await hashPassword(Math.random().toString(36).slice(2)),
      displayName: oauthUser.displayName,
      orgId: org._id,
      roles: ['admin'],
      oauthIdentities: [{ provider, providerUserId: oauthUser.providerUserId }]
    });
  }

  const appToken = signToken({ id: String(user._id), orgId: String(user.orgId), roles: user.roles });
  setAuthCookie(res, appToken);
  if (oauthState.redirectAfterLogin) {
    const redirectUrl = new URL(oauthState.redirectAfterLogin);
    redirectUrl.searchParams.set('oauth_login', 'success');
    res.redirect(302, redirectUrl.toString());
    return;
  }

  res.json({ token: appToken, user: { id: user._id, email: user.email, displayName: user.displayName, roles: user.roles } });
});
