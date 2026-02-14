import { RoleModel } from '../models/role.js';

export async function resolvePermissions(roleNames: string[]): Promise<string[]> {
  const roles = await RoleModel.find({ name: { $in: roleNames } }).lean();
  const set = new Set<string>();
  roles.forEach((r) => r.permissions.forEach((p) => set.add(p)));
  return Array.from(set);
}

export async function ensureSystemRoles(): Promise<void> {
  const roles = [
    {
      name: 'admin',
      permissions: [
        'members:read',
        'members:write',
        'announcements:read',
        'announcements:write',
        'server:manage',
        'chat:read',
        'chat:write'
      ],
      isSystem: true
    },
    {
      name: 'member',
      permissions: ['members:read', 'announcements:read', 'chat:read', 'chat:write', 'profile:write'],
      isSystem: true
    }
  ];

  for (const role of roles) {
    await RoleModel.updateOne({ name: role.name }, { $setOnInsert: role }, { upsert: true });
  }
}
