import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { InjectDrizzle } from '@nestjs/drizzle';
import { fromString } from 'typeid-js';
import type { Redis } from 'ioredis';
import type { Database } from '../db/database.js';
import { tenantMemberships } from '../db/schema.js';
import { REDIS_CLIENT } from '../redis/redis.module.js';

const CACHE_PREFIX = 'memberships:';
const CACHE_TTL_SECONDS = 300; // 5 min safety net; explicit invalidation keeps it fresh

@Injectable()
export class MembershipsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  /** The tenant ids the user belongs to. Redis first, Postgres fallback + warm-up. */
  async memberOf(userId: string): Promise<Set<string>> {
    const key = CACHE_PREFIX + userId;
    const cached = await this.redis.get(key).catch(() => null);
    if (cached) return new Set(JSON.parse(cached) as string[]);

    const rows = await this.db
      .select({ tenantId: tenantMemberships.tenantId })
      .from(tenantMemberships)
      .where(eq(tenantMemberships.userId, fromString(userId, 'user')));

    const ids = rows.map((r) => String(r.tenantId));
    await this.redis.set(key, JSON.stringify(ids), 'EX', CACHE_TTL_SECONDS).catch(() => {});
    return new Set(ids);
  }

  /** Called whenever the user's memberships change. */
  async invalidate(userId: string): Promise<void> {
    await this.redis.del(CACHE_PREFIX + userId).catch(() => {});
  }
}
