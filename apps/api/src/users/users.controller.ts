import { isTimeZone } from '@braid/shared';
import { Body, Controller, Get, HttpCode, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ZodPipe } from '../common/zod.pipe.js';
import { config } from '../config.js';
import type { User } from '../db/schema.js';
import { AuthGuard, CurrentUser, TOKEN_COOKIE } from './auth.guard.js';
import { UsersService } from './users.service.js';

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

const timezone = z.string().refine(isTimeZone, 'Unknown time zone');
const createWorkspace = z.object({ timezone });
const updateMe = z.object({
  timezone: timezone.optional(),
  workdayEnd: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM')
    .optional(),
});

function toView(user: User) {
  return { timezone: user.timezone, workdayEnd: user.workdayEnd.slice(0, 5) };
}

@Controller()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /** Opens this browser's workspace, or makes a new one on the first visit. No sign-up. */
  @Post('workspace')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async open(
    @Body(new ZodPipe(createWorkspace)) body: z.infer<typeof createWorkspace>,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const existing: unknown = request.cookies?.[TOKEN_COOKIE];
    const known = typeof existing === 'string' && (await this.users.findByToken(existing));
    if (known) return toView(known);

    const { user, token } = await this.users.create(body.timezone);
    response.cookie(TOKEN_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config().isProduction,
      maxAge: YEAR_MS,
      path: '/api',
    });
    return toView(user);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: User) {
    return toView(user);
  }

  @Patch('me')
  @UseGuards(AuthGuard)
  async update(
    @CurrentUser() user: User,
    @Body(new ZodPipe(updateMe)) body: z.infer<typeof updateMe>,
  ) {
    return toView(Object.keys(body).length ? await this.users.update(user.id, body) : user);
  }
}
