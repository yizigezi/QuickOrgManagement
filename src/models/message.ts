import { Schema, model, type InferSchemaType, Types } from 'mongoose';

const messageSchema = new Schema(
  {
    orgId: { type: Types.ObjectId, ref: 'Organization', required: true },
    senderId: { type: Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true },
    channel: { type: String, default: 'general' }
  },
  { timestamps: true }
);

export type Message = InferSchemaType<typeof messageSchema>;
export const MessageModel = model('Message', messageSchema);
