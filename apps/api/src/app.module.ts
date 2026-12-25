import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DatabaseModule } from './db/database.module.js';
import { DaysModule } from './days/days.module.js';
import { HealthController } from './health/health.controller.js';
import { SessionsModule } from './sessions/sessions.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ limit: 120, ttl: 60_000 }]),
    DatabaseModule,
    UsersModule,
    SessionsModule,
    DaysModule,
  ],
  controllers: [HealthController],
  // useExisting (not useClass) lets the tests replace the guard.
  providers: [ThrottlerGuard, { provide: APP_GUARD, useExisting: ThrottlerGuard }],
})
export class AppModule {}
