import { isLocalDate } from '@braid/shared';
import { Controller, Get, Module, Param, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { ZodPipe } from '../common/zod.pipe.js';
import type { User } from '../db/schema.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { AuthGuard, CurrentUser } from '../users/auth.guard.js';
import { UsersModule } from '../users/users.module.js';
import { DaysService } from './days.service.js';

const date = z.string().refine(isLocalDate, 'Use YYYY-MM-DD');

@Controller('days')
@UseGuards(AuthGuard)
export class DaysController {
  constructor(private readonly days: DaysService) {}

  @Get(':date')
  get(@CurrentUser() user: User, @Param('date', new ZodPipe(date)) day: string) {
    return this.days.get(user, day);
  }
}

@Module({
  imports: [UsersModule, SessionsModule],
  controllers: [DaysController],
  providers: [DaysService],
})
export class DaysModule {}
