import { Module } from '@nestjs/common';
import { TenantGuard } from './tenant.guard.js';
import { MembershipsService } from './memberships.cache.js';

@Module({
  providers: [MembershipsService, TenantGuard],
  exports: [MembershipsService],
})
export class TenantsModule {}
