import { Can } from '@nestjs/authorization';
import { PermissionPolicy } from './permission.policy.js';

/**
 * Declares the permission a route requires, e.g.
 * `@RequirePermission(Permissions.UsersCreate)`.
 *
 * Wrapped over @Can() so route declarations read as permission names.
 * Routes without any check (or @Public / @Can.Anyone) are denied by
 * default once AuthorizationModule is registered.
 */
export const RequirePermission = (permission: string) =>
  Can(PermissionPolicy, 'check', () => [permission]);
