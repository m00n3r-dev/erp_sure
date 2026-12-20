import { Global, Module } from '@nestjs/common';
import { Redis } from 'ioredis';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

/**
 * Global module providing the shared Redis client.
 *
 * Inject with `@Inject(REDIS_CLIENT) redis: Redis` and use the standard
 * methods: `get`, `set` (TTL in seconds), `del`, `incr`, `expire`.
 * Keys used by different features must be namespaced, e.g. `session:<id>`.
 */
@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: (): Redis =>
        new Redis({
          host: process.env.REDIS_HOST ?? '127.0.0.1',
          port: Number(process.env.REDIS_PORT ?? 6379),
          maxRetriesPerRequest: 2,
          // Let Nest's shutdown hooks close the connection cleanly.
          lazyConnect: false,
        }),
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
