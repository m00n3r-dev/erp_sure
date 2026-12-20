import { index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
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

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Tenant = typeof tenants.$inferSelect;
export type NewTenant = typeof tenants.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
