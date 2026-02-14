import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { AnnouncementModel } from '../models/announcement.js';

const schema = z.object({
  title: z.string().min(1),
  content: z.string().min(1)
});

export const announcementsRouter = Router();

announcementsRouter.use(requireAuth);

announcementsRouter.get('/', requirePermission('announcements:read'), async (req, res) => {
  const items = await AnnouncementModel.find({ orgId: req.authUser!.orgId })
    .sort({ publishedAt: -1 })
    .populate('authorId', 'displayName email')
    .lean();
  res.json(items);
});

announcementsRouter.post('/', requirePermission('announcements:write'), async (req, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());

  const item = await AnnouncementModel.create({
    orgId: req.authUser!.orgId,
    authorId: req.authUser!.id,
    title: parsed.data.title,
    content: parsed.data.content,
    publishedAt: new Date()
  });
  res.status(201).json(item);
});
