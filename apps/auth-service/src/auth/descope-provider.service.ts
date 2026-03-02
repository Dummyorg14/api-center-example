import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import DescopeClient from '@descope/node-sdk';
import { ValidatedUser } from '@platform/contracts';

/**
 * DescopeProviderService handles all Descope SDK interactions for the auth service.
 *
 * WHY separate from the gateway's DescopeService: The auth service needs management
 * operations (create user, assign roles, revoke sessions) that the gateway doesn't.
 * Keeping them in separate services respects single-responsibility and avoids
 * the gateway having a management key it doesn't need.
 */
@Injectable()
export class DescopeProviderService {
  private readonly logger = new Logger(DescopeProviderService.name);
  private readonly client: ReturnType<typeof DescopeClient>;

  constructor(private readonly configService: ConfigService) {
    const projectId = this.configService.getOrThrow<string>('DESCOPE_PROJECT_ID');
    const managementKey = this.configService.getOrThrow<string>('DESCOPE_MANAGEMENT_KEY');

    this.client = DescopeClient({
      projectId,
      managementKey,
    });
  }

  /**
   * Validate a session token and return typed user info.
   */
  async validateToken(token: string): Promise<ValidatedUser> {
    try {
      const authInfo = await this.client.validateSession(token);
      const claims = authInfo.token as Record<string, unknown>;

      return {
        userId: (claims['sub'] as string) ?? '',
        email: (claims['email'] as string) ?? '',
        roles: (claims['roles'] as string[]) ?? [],
        tribeId: (claims['tribeId'] as string) ?? (claims['tenantId'] as string) ?? 'platform',
        tenantId: (claims['tenantId'] as string) || undefined,
        displayName: (claims['name'] as string) || undefined,
        customClaims: claims,
      };
    } catch (error) {
      this.logger.warn(`Token validation failed: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * Create a new user in Descope with specified roles.
   */
  async createUser(
    email: string,
    displayName: string,
    roles: string[],
    tenantId?: string,
  ): Promise<{ userId: string }> {
    try {
      const response = await this.client.management.user.create(email, {
        email,
        displayName,
        roles,
        userTenants: tenantId
          ? [{ tenantId, roleNames: roles }]
          : undefined,
      });

      const userId = (response.data as { userId?: string })?.userId ?? '';
      this.logger.log(`Created user ${email} with ID ${userId}`);
      return { userId };
    } catch (error) {
      this.logger.error(`Failed to create user ${email}: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * Get roles for a specific user.
   */
  async getUserRoles(userId: string): Promise<string[]> {
    try {
      const response = await this.client.management.user.load(userId);
      const user = response.data as { roleNames?: string[] };
      return user?.roleNames ?? [];
    } catch (error) {
      this.logger.error(`Failed to load roles for user ${userId}: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * Revoke all sessions for a user — used when user account is deleted.
   */
  async revokeUserSessions(userId: string): Promise<void> {
    try {
      await this.client.management.user.logoutUserByUserId(userId);
      this.logger.log(`Revoked all sessions for user ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to revoke sessions for user ${userId}: ${(error as Error).message}`,
      );
      throw error;
    }
  }

  /**
   * Delete a user from Descope entirely.
   */
  async deleteUser(userId: string): Promise<void> {
    try {
      await this.client.management.user.delete(userId);
      this.logger.log(`Deleted user ${userId} from Descope`);
    } catch (error) {
      this.logger.error(`Failed to delete user ${userId}: ${(error as Error).message}`);
      throw error;
    }
  }
}
