import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { asc, eq } from 'drizzle-orm';
import { InjectDrizzle } from '@nestjs/drizzle';
import { fromString } from 'typeid-js';
import { userRoles, users } from '../db/schema.js';
import type { Database } from '../db/database.js';

@Injectable()
export class UsersService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  list() {
    return this.db
      .select({ id: users.id, name: users.name, email: users.email, createdAt: users.createdAt })
      .from(users)
      .orderBy(asc(users.createdAt));
  }

  /** Admin panel user creation: admins set the first password. 409 on duplicate email. */
  async create(input: { name: string; email: string; password: string }) {
    try {
      const [created] = await this.db
        .insert(users)
        .values({ name: input.name, email: input.email, passwordHash: await bcrypt.hash(input.password, 10) })
        .returning({ id: users.id, name: users.name, email: users.email, createdAt: users.createdAt });
      return created;
    } catch (err) {
      // Postgres unique violation 23505: concurrent insert won the race.
      if ((err as { cause?: { code?: string } }).cause?.code === '23505') {
        throw new ConflictException('Email is already in use');
      }
      throw err;
    }
  }

  async assignRole(userId: string, roleId: string) {
    const [user] = await this.db.select().from(users).where(eq(users.id, fromString(userId, 'user'))).limit(1);
    if (!user) throw new NotFoundException('User not found');
    await this.db.insert(userRoles).values({ userId: fromString(userId, 'user'), roleId: fromString(roleId, 'role') });
  }
}
