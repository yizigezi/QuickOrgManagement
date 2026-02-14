import { Schema, model, type InferSchemaType, Types } from 'mongoose';

const oauthIdentitySchema = new Schema(
  {
    provider: { type: String, required: true },
    providerUserId: { type: String, required: true }
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    displayName: { type: String, required: true },
    orgId: { type: Types.ObjectId, ref: 'Organization', required: true },
    roles: { type: [String], default: ['member'] },
    oauthIdentities: { type: [oauthIdentitySchema], default: [] }
  },
  { timestamps: true }
);

export type User = InferSchemaType<typeof userSchema>;
export const UserModel = model('User', userSchema);
