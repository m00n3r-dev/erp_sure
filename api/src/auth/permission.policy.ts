import { Injectable } from '@nestjs/common';
import { Policy } from '@nestjs/authorization';
import type { RequestUser } from './session.guard.js';
import { PermissionsService } from './permissions.cache.js';

/**
 * The single policy behind @RequirePermission: the ability `check`
 * receives the permission name and answers whether the user holds it.
 */
@Policy()
export class PermissionPolicy {
  constructor(private readonly permissions: PermissionsService) {}

  async check(user: RequestUser | null, permission: string): Promise<boolean> {
    if (!user) return false;
    const held = await this.permissions.forUser(user.id);
    return held.has(permission);
  }
}
