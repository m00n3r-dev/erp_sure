import { Module } from '@nestjs/common';
import { AuthorizationGuard, AuthorizationModule } from '@nestjs/authorization';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { SessionGuard } from './session.guard.js';
import { PermissionPolicy } from './permission.policy.js';
import { PermissionsService } from './permissions.cache.js';

@Module({
  imports: [
    // SessionGuard (a global APP_GUARD registered below) puts the user on
    // request.user; tell AuthorizationGuard where to read it.
    AuthorizationModule.forRoot({
      getUser: (context) => context.switchToHttp().getRequest()?.user,
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PermissionsService,
    PermissionPolicy,
    // Order matters: SessionGuard sets the user, AuthorizationGuard checks it.
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_GUARD, useClass: AuthorizationGuard },
  ],
  exports: [PermissionsService],
})
export class AuthModule {}
