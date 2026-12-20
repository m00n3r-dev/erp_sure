/**
 * Seeds roles and permissions: creates every permission from
 * src/auth/permissions.ts, an `admin` role holding all of them, and
 * grants the admin role to the given user (default: admin@erp.local).
 *
 *   bun --env-file=.env scripts/seed-rbac.ts [userEmail]
 *
 * Idempotent: existing rows are left alone; missing ones are added.
 */
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { permissions, roles, rolePermissions, userRoles, users } from '../src/db/schema.js';
import { ALL_PERMISSIONS } from '../src/auth/permissions.js';

const userEmail = process.argv[2] ?? 'admin@erp.local';
const db = drizzle(process.env.DATABASE_URL!);

// permissions
for (const { name, description } of ALL_PERMISSIONS) {
  const [existing] = await db.select().from(permissions).where(eq(permissions.name, name)).limit(1);
  if (!existing) {
    await db.insert(permissions).values({ name, description });
    console.log(`permission created: ${name}`);
  }
}

// admin role with all permissions
let [adminRole] = await db.select().from(roles).where(eq(roles.name, 'admin')).limit(1);
if (!adminRole) {
  [adminRole] = await db.insert(roles).values({ name: 'admin', description: 'Full access' }).returning();
  console.log('role created: admin');
}

const allPerms = await db.select().from(permissions);
for (const perm of allPerms) {
  const [existing] = await db
    .select()
    .from(rolePermissions)
    .where(eq(rolePermissions.roleId, adminRole.id))
    .limit(1);
  const has = await db
    .select()
    .from(rolePermissions)
    .where(eq(rolePermissions.permissionId, perm.id))
    .limit(1);
  if (!has[0]) {
    await db.insert(rolePermissions).values({ roleId: adminRole.id, permissionId: perm.id });
  }
}
console.log(`admin role holds ${allPerms.length} permissions`);

// grant admin role to the user
const [user] = await db.select().from(users).where(eq(users.email, userEmail)).limit(1);
if (!user) {
  console.error(`User ${userEmail} not found — run scripts/seed-user.ts first.`);
  process.exit(1);
}
const already = await db.select().from(userRoles).where(eq(userRoles.userId, user.id)).limit(1);
if (!already[0]) {
  await db.insert(userRoles).values({ userId: user.id, roleId: adminRole.id });
  console.log(`admin role granted to ${userEmail}`);
} else {
  console.log(`${userEmail} already has roles.`);
}
process.exit(0);
