import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Redis } from 'ioredis';
import { SESSION_KEY_PREFIX, SESSION_TTL_SECONDS } from './auth.constants.js';
import type { RequestUser } from './session.guard.js';
import type { Database } from '../db/database.js';
import { sessions, users } from '../db/schema.js';
import { REDIS_CLIENT } from '../redis/redis.module.js';

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  /**
   * Verify credentials and create a session. Returns the raw token (goes into
   * the http-only cookie) and the user. Wrong credentials answer 401.
   */
  async login(email: string, password: string): Promise<{ token: string; user: RequestUser }> {
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

    await this.db.insert(sessions).values({
      userId: user.id,
      tokenHash: sha256(token),
      expiresAt,
    });

    const cached = JSON.stringify({ id: user.id, email: user.email, name: user.name });
    await this.redis.set(SESSION_KEY_PREFIX + token, cached, 'EX', SESSION_TTL_SECONDS);

    return { token, user: { id: user.id, email: user.email, name: user.name } };
  }

  /** Delete the session everywhere. Safe to call twice or with a stale token. */
  async logout(token: string): Promise<void> {
    await this.redis.del(SESSION_KEY_PREFIX + token).catch(() => {});
    await this.db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  }
}
