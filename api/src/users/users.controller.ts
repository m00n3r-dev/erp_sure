import { Body, Controller, Get, Post } from '@nestjs/common';
import { z } from 'zod';
import { RequirePermission } from '../auth/require-permission.decorator.js';
import { Permissions } from '../auth/permissions.js';
import { UsersService } from './users.service.js';

const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
});

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermission(Permissions.UsersRead)
  list() {
    return this.usersService.list();
  }

  @Post()
  @RequirePermission(Permissions.UsersCreate)
  create(@Body({ schema: createUserSchema }) body: { name: string; email: string; password: string }) {
    return this.usersService.create(body);
  }
}
