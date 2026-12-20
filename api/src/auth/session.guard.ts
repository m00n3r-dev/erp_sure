import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { createHash } from 'node:crypto';
import { and, eq, gt } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Redis } from 'ioredis';
import { SESSION_COOKIE, SESSION_KEY_PREFIX } from './auth.constants.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';
import type { Database } from '../db/database.js';
import { sessions, users } from '../db/schema.js';
import { REDIS_CLIENT } from '../redis/redis.module.js';

/** The authenticated user attached to the request by SessionGuard. */
export interface RequestUser {
  id: string;
  email: string;
  name: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: RequestUser;
    sessionToken?: string;
  }
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectDrizzle() private readonly db: Database,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const token = request.cookies?.[SESSION_COOKIE];
    if (!token) throw new UnauthorizedException('Not authenticated');

    const user = (await this.redis.get(SESSION_KEY_PREFIX + token)) ?? (await this.loadFromDb(token));
    if (!user) throw new UnauthorizedException('Session expired or invalid');

    request.user = JSON.parse(user) as RequestUser;
    request.sessionToken = token;
    return true;
  }

  /** Redis miss: fall back to Postgres and warm the cache. */
  private async loadFromDb(token: string): Promise<string | null> {
    const tokenHash = sha256(token);
    const [row] = await this.db
      .select({
        userId: users.id,
        email: users.email,
        name: users.name,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
      .limit(1);

    if (!row) return null;

    const cached = JSON.stringify({ id: row.userId, email: row.email, name: row.name });
    // Cache until the session expires (TTL in seconds). Ignore failures: the DB check already passed.
    const ttl = Math.floor((new Date(row.expiresAt).getTime() - Date.now()) / 1000);
    if (ttl > 0) {
      await this.redis.set(SESSION_KEY_PREFIX + token, cached, 'EX', ttl).catch(() => {});
    }
    return cached;
  }
}
