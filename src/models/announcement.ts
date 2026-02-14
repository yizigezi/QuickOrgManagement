import { Schema, model, type InferSchemaType, Types } from 'mongoose';

const announcementSchema = new Schema(
  {
    orgId: { type: Types.ObjectId, ref: 'Organization', required: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
    authorId: { type: Types.ObjectId, ref: 'User', required: true },
    publishedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

export type Announcement = InferSchemaType<typeof announcementSchema>;
export const AnnouncementModel = model('Announcement', announcementSchema);
