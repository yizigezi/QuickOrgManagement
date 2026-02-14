import { Schema, model, type InferSchemaType } from 'mongoose';

const systemSettingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: String, required: true }
  },
  { timestamps: true }
);

export type SystemSetting = InferSchemaType<typeof systemSettingSchema>;
export const SystemSettingModel = model('SystemSetting', systemSettingSchema);
