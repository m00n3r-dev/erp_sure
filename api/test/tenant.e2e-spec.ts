import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { fromString } from 'typeid-js';
import request from 'supertest';
import { getDrizzleToken } from '@nestjs/drizzle';
import { AppModule } from '../src/app.module.js';
import { SESSION_COOKIE } from '../src/auth/auth.constants.js';
import type { Database } from '../src/db/database.js';
import { tenantMemberships, tenants, users } from '../src/db/schema.js';

describe('Tenant resolution (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  const email = 'e2e-tenant@test.dev';
  const password = 'correct horse battery staple';
  const memberTenantId = 'tenant_01maa51aegfk6a63rxj6acm1c4';
  const strangerTenantId = 'tenant_01maa51aehfk6a63s7rxk8awet';
  let cookie: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
    db = app.get<Database>(getDrizzleToken());

    const [user] = await db
      .insert(users)
      .values({ name: 'T', email, passwordHash: await bcrypt.hash(password, 10) })
      .returning();
    await db.insert(tenants).values({
      id: fromString(memberTenantId, 'tenant'),
      name: 'E2E Member Tenant',
      dbHost: 'localhost',
      dbPort: '5432',
      dbName: 'tenant_e2e_member',
      dbUser: 'postgres',
      dbPassword: 'placeholder',
    });
    await db.insert(tenantMemberships).values({ userId: user.id, tenantId: fromString(memberTenantId, 'tenant') });
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.email, email)); // memberships cascade
    await db.delete(tenants).where(eq(tenants.id, fromString(memberTenantId, 'tenant')));
    await app.close();
  });

  it('member tenant passes; stranger tenant 403; no header passes tenant-less', async () => {
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password });
    cookie = login.headers['set-cookie'][0].split(';')[0];

    // no header: /auth/me works tenant-less
    const noHeader = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie)
      .send();
    expect(noHeader.status).toBe(200);

    // member tenant
    const member = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie)
      .set('X-Tenant-Id', memberTenantId)
      .send();
    expect(member.status).toBe(200);

    // stranger tenant
    const stranger = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookie)
      .set('X-Tenant-Id', strangerTenantId)
      .send();
    expect(stranger.status).toBe(403);
  });

  it('without a session, any tenant header is 401 (guard order)', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/me')
      .set('X-Tenant-Id', memberTenantId)
      .send();
    expect(res.status).toBe(401);
  });
});
