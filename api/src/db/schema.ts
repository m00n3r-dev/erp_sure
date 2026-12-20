import { index, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { primaryTypeId, typeId } from './type-id.js';

export const users = pgTable('users', {
  /** Primary key, generated with the `user_` prefix. */
  id: primaryTypeId('user'),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const tenants = pgTable('tenants', {
  /** Primary key, generated with the `tenant_` prefix. */
  id: primaryTypeId('tenant'),
  name: text('name').notNull().unique(),
  /** Database login information for the tenant's separate database. */
  dbHost: text('db_host').notNull(),
  dbPort: text('db_port').notNull(),
  dbName: text('db_name').notNull(),
  dbUser: text('db_user').notNull(),
  dbPassword: text('db_password').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  'sessions',
  {
    id: primaryTypeId('sess'),
    userId: typeId('user', 'user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** SHA-256 hash of the opaque session token; the raw token only lives in the cookie. */
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('sessions_user_id_idx').on(t.userId)],
);

/** Every checkable action in the app, named `resource.action` (e.g. `users.create`). */
export const permissions = pgTable('permissions', {
  id: primaryTypeId('perm'),
  name: text('name').notNull().unique(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const roles = pgTable('roles', {
  id: primaryTypeId('role'),
  name: text('name').notNull().unique(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const rolePermissions = pgTable(
  'role_permissions',
  {
    roleId: typeId('role', 'role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    permissionId: typeId('perm', 'permission_id')
      .notNull()
      .references(() => permissions.id, { onDelete: 'cascade' }),
  },
  (t) => [
    index('role_permissions_role_id_idx').on(t.roleId),
    // The same permission twice on one role is meaningless.
    uniqueIndex('role_permissions_unique').on(t.roleId, t.permissionId),
  ],
);

export const userRoles = pgTable(
  'user_roles',
  {
    userId: typeId('user', 'user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleId: typeId('role', 'role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
  },
  (t) => [
    index('user_roles_user_id_idx').on(t.userId),
    uniqueIndex('user_roles_unique').on(t.userId, t.roleId),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Tenant = typeof tenants.$inferSelect;
export type NewTenant = typeof tenants.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type Permission = typeof permissions.$inferSelect;
export type NewPermission = typeof permissions.$inferInsert;
export type Role = typeof roles.$inferSelect;
export type NewRole = typeof roles.$inferInsert;
export type RolePermission = typeof rolePermissions.$inferSelect;
export type UserRole = typeof userRoles.$inferSelect;

export const tenantMemberships = pgTable(
  'tenant_memberships',
  {
    id: primaryTypeId('mem'),
    userId: typeId('user', 'user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tenantId: typeId('tenant', 'tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('tenant_memberships_user_id_idx').on(t.userId),
    uniqueIndex('tenant_memberships_unique').on(t.userId, t.tenantId),
  ],
);

export type TenantMembership = typeof tenantMemberships.$inferSelect;
