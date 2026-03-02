import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { METADATA_KEYS, ValidatedUser } from '@platform/contracts';
import { DescopeService } from './descope.service';

/**
 * DescopeAuthGuard is the global authentication guard for the API Gateway.
 *
 * It extracts the Bearer token from the Authorization header, validates it
 * via Descope, and attaches the decoded user to request.user.
 *
 * Routes decorated with @Public() skip validation entirely (e.g., health checks).
 */
@Injectable()
export class DescopeAuthGuard implements CanActivate {
  private readonly logger = new Logger(DescopeAuthGuard.name);

  constructor(
    private readonly descopeService: DescopeService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check for @Public() decorator — skip auth if present
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(METADATA_KEYS.IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: ValidatedUser }>();
    const authHeader = request.headers.authorization;

    if (!authHeader) {
      throw new UnauthorizedException('Missing Authorization header');
    }

    // Support "Bearer <token>" format only — reject other schemes
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      throw new UnauthorizedException('Invalid Authorization header format. Expected: Bearer <token>');
    }

    const token = parts[1];

    try {
      const user = await this.descopeService.validateToken(token);
      request.user = user;
      return true;
    } catch (error) {
      this.logger.warn(`Authentication failed: ${(error as Error).message}`);
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
