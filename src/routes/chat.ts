import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { MessageModel } from '../models/message.js';

const schema = z.object({
  content: z.string().min(1),
  channel: z.string().min(1).default('general')
});

export const chatRouter = Router();

chatRouter.use(requireAuth);

chatRouter.get('/', requirePermission('chat:read'), async (req, res) => {
  const channel = String(req.query.channel ?? 'general');
  const messages = await MessageModel.find({ orgId: req.authUser!.orgId, channel })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('senderId', 'displayName email')
    .lean();
  res.json(messages.reverse());
});

chatRouter.post('/', requirePermission('chat:write'), async (req, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const message = await MessageModel.create({
    orgId: req.authUser!.orgId,
    senderId: req.authUser!.id,
    content: parsed.data.content,
    channel: parsed.data.channel
  });

  res.status(201).json(message);
});
