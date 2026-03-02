import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ValidatedUser, METADATA_KEYS } from '@platform/contracts';

/**
 * RolesGuard checks that the authenticated user has at least one of the
 * required roles declared via @Roles() decorator.
 *
 * If no @Roles() decorator is present on the handler, access is allowed
 * (the route has no role restriction beyond authentication).
 *
 * Must be applied AFTER an auth guard (DescopeAuthGuard or PlatformContextGuard)
 * that populates request.user.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[] | undefined>(
      METADATA_KEYS.ROLES,
      [context.getHandler(), context.getClass()],
    );

    // No @Roles() decorator → no restriction
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: ValidatedUser }>();
    const user = request.user;

    if (!user) {
      this.logger.warn('RolesGuard: No user on request — was an auth guard applied first?');
      throw new ForbiddenException('No authenticated user context');
    }

    const hasRole = requiredRoles.some((role: string) => user.roles.includes(role));

    if (!hasRole) {
      this.logger.warn(
        `User ${user.userId} lacks required roles [${requiredRoles.join(', ')}]. Has: [${user.roles.join(', ')}]`,
      );
      throw new ForbiddenException(
        `Insufficient permissions. Required roles: [${requiredRoles.join(', ')}]`,
      );
    }

    return true;
  }
}
