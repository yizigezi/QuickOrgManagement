import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { UserModel } from '../models/user.js';
import { hashPassword } from '../services/auth.js';

const createSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  displayName: z.string().min(1),
  roles: z.array(z.string()).default(['member'])
});

const updateSchema = z.object({
  displayName: z.string().min(1).optional(),
  roles: z.array(z.string()).optional()
});

export const membersRouter = Router();

membersRouter.use(requireAuth);

membersRouter.get('/', requirePermission('members:read'), async (req, res) => {
  const users = await UserModel.find({ orgId: req.authUser!.orgId }).select('email displayName roles createdAt').lean();
  res.json(
    users.map((u) => ({
      id: String(u._id),
      email: u.email,
      displayName: u.displayName,
      roles: u.roles,
      createdAt: u.createdAt
    }))
  );
});

membersRouter.post('/', requirePermission('members:write'), async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const exists = await UserModel.findOne({ email: parsed.data.email });
  if (exists) return res.status(409).json({ message: 'Email already exists' });

  const user = await UserModel.create({
    email: parsed.data.email,
    passwordHash: await hashPassword(parsed.data.password),
    displayName: parsed.data.displayName,
    orgId: req.authUser!.orgId,
    roles: parsed.data.roles
  });

  res.status(201).json({ id: String(user._id), email: user.email, displayName: user.displayName, roles: user.roles });
});

membersRouter.patch('/:id', requirePermission('members:write'), async (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const user = await UserModel.findOneAndUpdate(
    { _id: req.params.id, orgId: req.authUser!.orgId },
    { $set: parsed.data },
    { new: true }
  ).select('email displayName roles').lean();

  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ id: String(user._id), email: user.email, displayName: user.displayName, roles: user.roles });
});

membersRouter.delete('/:id', requirePermission('members:write'), async (req, res) => {
  const deleted = await UserModel.findOneAndDelete({ _id: req.params.id, orgId: req.authUser!.orgId });
  if (!deleted) return res.status(404).json({ message: 'User not found' });
  res.json({ message: 'Member removed' });
});
