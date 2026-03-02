import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import DescopeClient from '@descope/node-sdk';
import { ValidatedUser } from '@platform/contracts';

/**
 * DescopeService wraps the Descope Node SDK for token validation.
 *
 * WHY a service wrapper: Isolates the third-party SDK behind a typed interface.
 * If we ever need to swap auth providers, only this file changes. Also gives us
 * a single place for error handling and logging around token operations.
 */
@Injectable()
export class DescopeService {
  private readonly logger = new Logger(DescopeService.name);
  private readonly descopeClient: ReturnType<typeof DescopeClient>;

  constructor(private readonly configService: ConfigService) {
    const projectId = this.configService.getOrThrow<string>('DESCOPE_PROJECT_ID');
    const managementKey = this.configService.get<string>('DESCOPE_MANAGEMENT_KEY', '');

    this.descopeClient = DescopeClient({
      projectId,
      managementKey: managementKey || undefined,
    });
  }

  /**
   * Validates a Descope session token (JWT) and returns a typed ValidatedUser.
   * Throws if the token is invalid or expired.
   */
  async validateToken(token: string): Promise<ValidatedUser> {
    try {
      const authInfo = await this.descopeClient.validateSession(token);

      // Extract claims from the validated token
      const jwt = authInfo.token;
      const claims = jwt as Record<string, unknown>;

      const userId = (claims['sub'] as string) ?? '';
      const email = (claims['email'] as string) ?? (claims['phone'] as string) ?? '';
      const roles = (claims['roles'] as string[]) ?? [];
      const tenantId = (claims['tenantId'] as string) ?? '';
      const displayName = (claims['name'] as string) ?? '';
      const tribeId = (claims['tribeId'] as string) ?? tenantId ?? 'platform';

      return {
        userId,
        email,
        roles,
        tribeId,
        tenantId: tenantId || undefined,
        displayName: displayName || undefined,
        customClaims: claims,
      };
    } catch (error) {
      this.logger.warn(`Token validation failed: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * Get the underlying Descope client for advanced operations (user management, etc.)
   * Only used by the auth-service, not by the gateway.
   */
  getClient(): ReturnType<typeof DescopeClient> {
    return this.descopeClient;
  }
}
