import { Router } from 'express';
import { z } from 'zod';
import { OrganizationModel } from '../models/organization.js';
import { UserModel } from '../models/user.js';
import { requireAuth } from '../middleware/auth.js';
import { authRateLimit } from '../middleware/rateLimit.js';
import { hashPassword, signToken, verifyPassword } from '../services/auth.js';
import { clearAuthCookie, setAuthCookie } from '../services/session.js';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  displayName: z.string().min(1),
  organizationName: z.string().min(1)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const profileSchema = z.object({
  displayName: z.string().min(1)
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6)
});

export const authRouter = Router();

authRouter.post('/register', authRateLimit, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const { email, password, displayName, organizationName } = parsed.data;
  const exists = await UserModel.findOne({ email });
  if (exists) return res.status(409).json({ message: 'Email already exists' });

  const org = await OrganizationModel.create({ name: organizationName, description: '' });
  const user = await UserModel.create({
    email,
    passwordHash: await hashPassword(password),
    displayName,
    orgId: org._id,
    roles: ['admin']
  });

  const token = signToken({ id: String(user._id), orgId: String(user.orgId), roles: user.roles });
  setAuthCookie(res, token);
  res.json({ token, user: { id: user._id, email: user.email, displayName: user.displayName, roles: user.roles } });
});

authRouter.post('/login', authRateLimit, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const user = await UserModel.findOne({ email: parsed.data.email });
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });

  const ok = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

  const token = signToken({ id: String(user._id), orgId: String(user.orgId), roles: user.roles });
  setAuthCookie(res, token);
  res.json({ token, user: { id: user._id, email: user.email, displayName: user.displayName, roles: user.roles } });
});

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Logged out' });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await UserModel.findById(req.authUser!.id).lean();
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({
    id: user._id,
    email: user.email,
    displayName: user.displayName,
    roles: user.roles,
    orgId: user.orgId,
    oauthProviders: user.oauthIdentities.map((x) => x.provider)
  });
});

authRouter.patch('/profile', requireAuth, async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const user = await UserModel.findByIdAndUpdate(
    req.authUser!.id,
    { $set: { displayName: parsed.data.displayName } },
    { new: true }
  ).lean();
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ id: user._id, displayName: user.displayName, email: user.email });
});

authRouter.patch('/security/password', requireAuth, async (req, res) => {
  const parsed = passwordSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  const user = await UserModel.findById(req.authUser!.id);
  if (!user) return res.status(404).json({ message: 'User not found' });

  const ok = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Invalid current password' });

  user.passwordHash = await hashPassword(parsed.data.newPassword);
  await user.save();
  res.json({ message: 'Password updated' });
});
