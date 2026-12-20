import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';
import { Public } from './auth/public.decorator.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /** Sample route: public (no session). Real app routes will require permissions. */
  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
