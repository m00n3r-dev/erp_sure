import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { AuthService } from './auth.service.js';
import { Public } from './public.decorator.js';
import { Can } from '@nestjs/authorization';import { SESSION_COOKIE, SESSION_TTL_SECONDS } from './auth.constants.js';
import type { RequestUser } from './session.guard.js';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public() // skips SessionGuard: a guest may log in
  @Can.Anyone() // skips AuthorizationGuard's deny-by-default
  @Post('login')
  async login(
    @Body({ schema: loginSchema }) body: { email: string; password: string },
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: RequestUser }> {
    const { token, user } = await this.auth.login(body.email, body.password);
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: SESSION_TTL_SECONDS * 1000,
      path: '/',
    });
    return { user };
  }

  /** Who is asking? The guard already resolved the session; 401 if none. */
  @Can.Anyone()
  @Get('me')
  me(@Req() req: Request): { user: RequestUser } {
    return { user: req.user! };
  }

  @Can.Anyone() // any signed-in user may sign themselves out
  @Post('logout')
  @HttpCode(204)
  async logout(
    @Res({ passthrough: true }) res: Response,
    // The guard guarantees these are set for non-public routes.
    @Req() req: Request & { sessionToken: string },
  ): Promise<void> {
    await this.auth.logout(req.sessionToken);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
  }
}
