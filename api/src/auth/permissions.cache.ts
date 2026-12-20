import { Injectable, Inject } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { InjectDrizzle } from '@nestjs/drizzle';
import { fromString } from 'typeid-js';
import type { Redis } from 'ioredis';
import type { Database } from '../db/database.js';
import { permissions, rolePermissions, userRoles } from '../db/schema.js';
import { REDIS_CLIENT } from '../redis/redis.module.js';

const CACHE_PREFIX = 'perms:';
const CACHE_TTL_SECONDS = 300; // 5 min safety net; explicit invalidation keeps it fresh

@Injectable()
export class PermissionsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  /** The user's permission names. Redis first, Postgres fallback + warm-up. */
  async forUser(userId: string): Promise<Set<string>> {
    const key = CACHE_PREFIX + userId;
    const cached = await this.redis.get(key).catch(() => null);
    if (cached) return new Set(JSON.parse(cached) as string[]);

    const rows = await this.db
      .select({ name: permissions.name })
      .from(userRoles)
      .innerJoin(rolePermissions, eq(rolePermissions.roleId, userRoles.roleId))
      .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
      .where(eq(userRoles.userId, fromString(userId, 'user')));

    const names = [...new Set(rows.map((r) => r.name))];
    await this.redis.set(key, JSON.stringify(names), 'EX', CACHE_TTL_SECONDS).catch(() => {});
    return new Set(names);
  }

  /** Called whenever a user's roles or a role's permissions change. */
  async invalidate(userId?: string): Promise<void> {
    if (userId) {
      await this.redis.del(CACHE_PREFIX + userId).catch(() => {});
    } else {
      // Role definition changed: everyone holding it is affected.
      const keys = await this.redis.keys(CACHE_PREFIX + '*');
      if (keys.length) await this.redis.del(...keys).catch(() => {});
    }
  }
}
