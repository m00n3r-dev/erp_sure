import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { TenantGuard } from '../src/tenants/tenant.guard.js';
import type { MembershipsService } from '../src/tenants/memberships.cache.js';

function makeContext(headerValue?: string) {
  const request: Record<string, unknown> = {
    headers: headerValue === undefined ? {} : { 'x-tenant-id': headerValue },
    user: { id: 'user_01', email: 'a@b.c', name: 'A' },
  };
  const ctx = {
    switchToHttp: () => ({ getRequest: () => request }),
    request,
  };
  return ctx as unknown as ExecutionContext & { request: Record<string, unknown> };
}

const memberships = {
  memberOf: vi.fn(async () => new Set(['tenant_01maa4ky4kfamb6vbfk34zdgpw'])),
} as unknown as MembershipsService;

describe('TenantGuard', () => {
  it('passes with no header and leaves tenantId undefined', async () => {
    const guard = new TenantGuard(memberships);
    const ctx = makeContext();
    expect(await guard.canActivate(ctx)).toBe(true);
    expect((ctx.request as Record<string, unknown>).tenantId).toBeUndefined();
    expect(memberships.memberOf).not.toHaveBeenCalled();
  });

  it('sets tenantId when the user is a member', async () => {
    const guard = new TenantGuard(memberships);
    const ctx = makeContext('tenant_01maa4ky4kfamb6vbfk34zdgpw');
    expect(await guard.canActivate(ctx)).toBe(true);
    expect((ctx.request as Record<string, unknown>).tenantId).toBe('tenant_01maa4ky4kfamb6vbfk34zdgpw');
  });

  it('rejects a non-member tenant with 403', async () => {
    const guard = new TenantGuard(memberships);
    const ctx = makeContext('tenant_other');
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      constructor: ForbiddenException,
    });
  });
});
