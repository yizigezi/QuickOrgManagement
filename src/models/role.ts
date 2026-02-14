import { Schema, model, type InferSchemaType } from 'mongoose';

const roleSchema = new Schema(
  {
    name: { type: String, unique: true, required: true },
    permissions: { type: [String], default: [] },
    isSystem: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export type Role = InferSchemaType<typeof roleSchema>;
export const RoleModel = model('Role', roleSchema);
