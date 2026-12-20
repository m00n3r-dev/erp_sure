/**
 * Every permission the app knows about, as `resource.action`.
 *
 * Adding a new action: add it here, then require it on the route with
 * `@RequirePermission(Permissions.X)` and seed the row (scripts/seed-rbac.ts
 * reads this list).
 */
export const Permissions = {
  UsersCreate: 'users.create',
  UsersRead: 'users.read',
  UsersUpdate: 'users.update',
  UsersDelete: 'users.delete',
  RolesManage: 'roles.manage',
  TenantsCreate: 'tenants.create',
  TenantsRead: 'tenants.read',
  TenantsUpdate: 'tenants.update',
  TenantsDelete: 'tenants.delete',
} as const;

export type PermissionName = (typeof Permissions)[keyof typeof Permissions];

export const ALL_PERMISSIONS: { name: PermissionName; description: string }[] = [
  { name: Permissions.UsersCreate, description: 'Create users' },
  { name: Permissions.UsersRead, description: 'View users' },
  { name: Permissions.UsersUpdate, description: 'Update users' },
  { name: Permissions.UsersDelete, description: 'Delete users' },
  { name: Permissions.RolesManage, description: 'Create and edit roles, assign permissions' },
  { name: Permissions.TenantsCreate, description: 'Create tenants and their databases' },
  { name: Permissions.TenantsRead, description: 'View tenants' },
  { name: Permissions.TenantsUpdate, description: 'Update tenants' },
  { name: Permissions.TenantsDelete, description: 'Delete tenants' },
];
