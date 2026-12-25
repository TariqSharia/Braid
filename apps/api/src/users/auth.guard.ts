import {
  createParamDecorator,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import type { User } from '../db/schema.js';
import { UsersService } from './users.service.js';

export const TOKEN_COOKIE = 'braid_token';

type RequestWithUser = Request & { user?: User };

/** Finds the workspace that belongs to the browser's cookie, or answers 401. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly users: UsersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token: unknown = request.cookies?.[TOKEN_COOKIE];
    const user = typeof token === 'string' ? await this.users.findByToken(token) : undefined;
    if (!user) throw new UnauthorizedException({ code: 'no_workspace' });
    request.user = user;
    return true;
  }
}

export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext): User => {
  return context.switchToHttp().getRequest<Required<RequestWithUser>>().user;
});
