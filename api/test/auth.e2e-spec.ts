import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { getDrizzleToken } from '@nestjs/drizzle';
import type { Redis } from 'ioredis';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { SESSION_COOKIE, SESSION_KEY_PREFIX } from '../src/auth/auth.constants.js';
import type { Database } from '../src/db/database.js';
import { sessions, users } from '../src/db/schema.js';
import { REDIS_CLIENT } from '../src/redis/redis.module.js';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let redis: Redis;
  const email = 'e2e-auth@test.dev';
  const password = 'correct horse battery staple';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();

    db = app.get<Database>(getDrizzleToken());
    redis = app.get<Redis>(REDIS_CLIENT);

    // seed a user to log in with
    await db
      .insert(users)
      .values({ name: 'E2E', email, passwordHash: await bcrypt.hash(password, 10) });
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.email, email)); // sessions cascade
    await app.close();
  });

  it('rejects login with wrong password', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'wrong' });
    expect(res.status).toBe(401);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('rejects login with unknown email', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'nobody@test.dev', password });
    expect(res.status).toBe(401);
  });

  it('logs in, sets http-only cookie, and session check passes', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password });
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe(email);

    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain(SESSION_COOKIE);

    const token = cookie.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`))![1];
    // session is in redis
    expect(await redis.get(SESSION_KEY_PREFIX + token)).not.toBeNull();
    // session row exists in postgres
    const [row] = await db.select().from(sessions);
    expect(row).toBeDefined();
  });

  it('protected route without cookie is 401', async () => {
    const res = await request(app.getHttpServer()).post('/auth/logout').send();
    expect(res.status).toBe(401);
  });

  it('logout deletes the session everywhere and clears the cookie', async () => {
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password });
    const token = login.headers['set-cookie'][0].match(new RegExp(`${SESSION_COOKIE}=([^;]+)`))![1];

    const res = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', `${SESSION_COOKIE}=${token}`)
      .send();
    expect(res.status).toBe(204);

    expect(await redis.get(SESSION_KEY_PREFIX + token)).toBeNull();
    const rows = await db.select().from(sessions).where(eq(sessions.tokenHash, createHash('sha256').update(token).digest('hex')));
    expect(rows).toHaveLength(0);

    // session no longer valid: logout again with same cookie is 401
    const again = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', `${SESSION_COOKIE}=${token}`)
      .send();
    expect(again.status).toBe(401);
  });
});
