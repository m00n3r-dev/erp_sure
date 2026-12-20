/**
 * Seeds an initial user so you can log in.
 *
 *   bun --env-file=.env scripts/seed-user.ts [email] [password] [name]
 *
 * Defaults: admin@erp.local / admin123 / Admin
 * Creates the user if missing; if the email already exists, nothing changes.
 */
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { users } from '../src/db/schema.js';

const email = process.argv[2] ?? 'admin@erp.local';
const password = process.argv[3] ?? 'admin123';
const name = process.argv[4] ?? 'Admin';

if (password.length < 8) {
  console.error('Password must be at least 8 characters.');
  process.exit(1);
}

const db = drizzle(process.env.DATABASE_URL!);

const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
if (existing) {
  console.log(`User ${email} already exists (id ${existing.id}) — nothing to do.`);
  process.exit(0);
}

const [created] = await db
  .insert(users)
  .values({ email, name, passwordHash: await bcrypt.hash(password, 10) })
  .returning();

console.log(`Created user: ${created.email} (${created.id}) — password: ${password}`);
console.log('Change this password after first login.');
process.exit(0);
