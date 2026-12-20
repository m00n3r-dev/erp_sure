import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { MembershipsService } from './memberships.cache.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by TenantGuard when a valid X-Tenant-Id header is presented. */
    tenantId?: string;
  }
}

export const TENANT_HEADER = 'x-tenant-id';

/**
 * Resolves the current tenant from the X-Tenant-Id header.
 * No header → the request is tenant-less (routes needing a tenant answer 400).
 * A header for a tenant the user is not a member of → 403.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly memberships: MembershipsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const tenantId = (request.headers[TENANT_HEADER] as string | undefined)?.trim();
    if (!tenantId) {
      request.tenantId = undefined;
      return true;
    }

    const memberOf = await this.memberships.memberOf(request.user!.id);
    if (!memberOf.has(tenantId)) {
      throw new ForbiddenException('Not a member of this tenant');
    }
    request.tenantId = tenantId;
    return true;
  }
}
