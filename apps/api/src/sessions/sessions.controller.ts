import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ZodPipe } from '../common/zod.pipe.js';
import type { User } from '../db/schema.js';
import { AuthGuard, CurrentUser } from '../users/auth.guard.js';
import {
  startSession,
  stopSession,
  updateSession,
  type StartSession,
  type StopSession,
  type UpdateSession,
} from './sessions.schemas.js';
import { SessionsService } from './sessions.service.js';

@Controller()
@UseGuards(AuthGuard)
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Get('names')
  names(@CurrentUser() user: User) {
    return this.sessions.names(user.id);
  }

  @Get('sessions/running')
  running(@CurrentUser() user: User) {
    return this.sessions.findRunning(user);
  }

  @Post('sessions')
  start(@CurrentUser() user: User, @Body(new ZodPipe(startSession)) body: StartSession) {
    return this.sessions.start(user.id, body);
  }

  @Post('sessions/:id/stop')
  @HttpCode(200)
  stop(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(stopSession)) body: StopSession,
  ) {
    return this.sessions.stop(user.id, id, body);
  }

  @Patch('sessions/:id')
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(updateSession)) body: UpdateSession,
  ) {
    return this.sessions.update(user.id, id, body);
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.sessions.remove(user.id, id);
  }
}
