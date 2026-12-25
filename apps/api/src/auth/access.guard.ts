import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { AppRequest, BEFORE_PASSWORD_CHANGE, IS_PUBLIC, NEEDED_ROLE, reaches } from './access';
import { AuthService } from './auth.service';
import { readSessionCookie } from './session-cookie';

const BY_METHOD: Record<string, Role | undefined> = {
  GET: 'VIEWER',
  HEAD: 'VIEWER',
  POST: 'EDITOR',
  PUT: 'EDITOR',
  PATCH: 'EDITOR',
  DELETE: 'MANAGER',
};
const REFUSED: Record<Role, string> = {
  VIEWER: 'Your account cannot open this',
  EDITOR: 'Your account can view records but not change them. Ask an administrator for access',
  MANAGER: 'Your account cannot delete records. Ask a manager or an administrator',
  ADMIN: 'Only an administrator can do this',
};

/**
 * Checks every request to the API. A new route is closed by default: reading needs an account, adding
 * and changing an editor, deleting a manager. `@Needs()` and `@Public()` say otherwise.
 */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AppRequest>();
    const { method, headers } = request;
    const setting = <T>(key: string) =>
      this.reflector.getAllAndOverride<T | undefined>(key, [
        context.getHandler(),
        context.getClass(),
      ]);

    // Another website must not be able to act with the session of the person visiting it.
    const from = headers['sec-fetch-site'];
    if (!['GET', 'HEAD'].includes(method) && (from === 'cross-site' || from === 'same-site')) {
      throw new ForbiddenException('Requests from other websites are refused');
    }
    if (setting<boolean>(IS_PUBLIC)) return true;

    const user = await this.auth.findUser(readSessionCookie(headers.cookie));
    if (!user) throw new UnauthorizedException('Sign in to continue');
    request.user = user;

    if (user.mustChangePassword && !setting<boolean>(BEFORE_PASSWORD_CHANGE)) {
      throw new ForbiddenException({
        message: 'Choose your own password first',
        code: 'PASSWORD_CHANGE_NEEDED',
      });
    }
    const needed = setting<Role>(NEEDED_ROLE) ?? BY_METHOD[method] ?? 'ADMIN';
    if (!reaches(user.role, needed)) throw new ForbiddenException(REFUSED[needed]);
    return true;
  }
}
