/**
 * Seeds a demo tenant and grants membership to a user.
 *
 *   bun --env-file=.env scripts/seed-tenant.ts [userEmail] [tenantName]
 *
 * Defaults: admin@erp.local / Demo Co
 * Creates the tenant if missing (placeholder db credentials — real
 * provisioning is manual for now); grants membership if missing.
 * Idempotent.
 */
import { and, eq } from 'drizzle-orm';
import { fromString } from 'typeid-js';
import { drizzle } from 'drizzle-orm/node-postgres';
import { tenantMemberships, tenants, users } from '../src/db/schema.js';

const userEmail = process.argv[2] ?? 'admin@erp.local';
const tenantName = process.argv[3] ?? 'Demo Co';
const db = drizzle(process.env.DATABASE_URL!);

const [user] = await db.select().from(users).where(eq(users.email, userEmail)).limit(1);
if (!user) {
  console.error(`User ${userEmail} not found — run scripts/seed-user.ts first.`);
  process.exit(1);
}

let [tenant] = await db.select().from(tenants).where(eq(tenants.name, tenantName)).limit(1);
if (!tenant) {
  // Placeholder connection info until app-driven provisioning exists; the
  // database itself is created manually (see README when task 8 lands).
  [tenant] = await db
    .insert(tenants)
    .values({
      name: tenantName,
      dbHost: 'localhost',
      dbPort: '5432',
      dbName: `tenant_${tenantName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      dbUser: 'postgres',
      dbPassword: 'placeholder',
    })
    .returning();
  console.log(`tenant created: ${tenant.name} (${tenant.id})`);
} else {
  console.log(`tenant exists: ${tenant.name} (${tenant.id})`);
}

const [existing] = await db
  .select()
  .from(tenantMemberships)
  .where(and(eq(tenantMemberships.userId, user.id), eq(tenantMemberships.tenantId, tenant.id)))
  .limit(1);
if (!existing) {
  await db.insert(tenantMemberships).values({ userId: user.id, tenantId: tenant.id });
  console.log(`membership granted: ${userEmail} -> ${tenant.name}`);
} else {
  console.log(`${userEmail} is already a member of ${tenant.name}`);
}
process.exit(0);
