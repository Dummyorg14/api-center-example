import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { ValidatedUser, PLATFORM_HEADERS } from '@platform/contracts';

/**
 * PlatformContextGuard is installed by tribe backends on their /internal/* routes.
 *
 * It validates that the request came from our API Gateway by checking the
 * x-platform-api-key header, then reconstructs the user context from the
 * forwarded headers into req.user.
 *
 * WHY a guard instead of middleware: Guards participate in NestJS's execution
 * pipeline and can be applied per-controller or globally. They also integrate
 * with the Reflector for decorator-based metadata (e.g., @Public()).
 */
@Injectable()
export class PlatformContextGuard implements CanActivate {
  private readonly logger = new Logger(PlatformContextGuard.name);

  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const apiKey = request.headers[PLATFORM_HEADERS.API_KEY] as string | undefined;
    const expectedKey = this.configService.get<string>('PLATFORM_API_KEY');

    if (!apiKey || !expectedKey) {
      this.logger.warn('Missing platform API key in request or configuration');
      throw new UnauthorizedException('Missing platform API key');
    }

    // Constant-time comparison would be ideal for production — using simple equality
    // here since the key is a shared secret, not a password hash
    if (apiKey !== expectedKey) {
      this.logger.warn('Invalid platform API key');
      throw new UnauthorizedException('Invalid platform API key');
    }

    // Reconstruct user context from forwarded headers
    const userId = request.headers[PLATFORM_HEADERS.USER_ID] as string | undefined;
    const userEmail = request.headers[PLATFORM_HEADERS.USER_EMAIL] as string | undefined;
    const userRolesRaw = request.headers[PLATFORM_HEADERS.USER_ROLES] as string | undefined;
    const tribeId = request.headers[PLATFORM_HEADERS.TRIBE_ID] as string | undefined;

    if (!userId || !userEmail || !tribeId) {
      this.logger.warn('Missing required platform forwarded headers');
      throw new UnauthorizedException('Missing required platform context headers');
    }

    let roles: string[] = [];
    try {
      roles = userRolesRaw ? JSON.parse(userRolesRaw) : [];
    } catch {
      this.logger.warn('Failed to parse x-user-roles header — defaulting to empty roles');
      roles = [];
    }

    const user: ValidatedUser = {
      userId,
      email: userEmail,
      roles,
      tribeId,
    };

    // Attach to request so downstream handlers can access it
    (request as Request & { user: ValidatedUser }).user = user;

    return true;
  }
}
