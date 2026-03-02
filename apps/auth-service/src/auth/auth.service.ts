import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import {
  ValidatedUser,
  KafkaTopic,
  UserCreatedPayload,
  CreateUserRequestDto,
  CreateUserResponseDto,
} from '@platform/contracts';
import { KafkaProducerService } from '@platform/kafka';
import { DescopeProviderService } from './descope-provider.service';

/**
 * AuthService is the application-layer orchestrator for auth operations.
 * It coordinates between Descope (identity provider) and Kafka (event bus).
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly descopeProvider: DescopeProviderService,
    private readonly kafkaProducer: KafkaProducerService,
  ) {}

  /**
   * Validate a token and return the user context.
   * This is the endpoint tribes call to verify a token without going through the gateway.
   */
  async validateToken(token: string): Promise<ValidatedUser> {
    return this.descopeProvider.validateToken(token);
  }

  /**
   * Get roles for a user by their ID.
   */
  async getUserRoles(userId: string): Promise<{ userId: string; roles: string[] }> {
    const roles = await this.descopeProvider.getUserRoles(userId);
    return { userId, roles };
  }

  /**
   * Create a new user in Descope and publish a user.account.created event.
   */
  async createUser(dto: CreateUserRequestDto): Promise<CreateUserResponseDto> {
    const { userId } = await this.descopeProvider.createUser(
      dto.email,
      dto.displayName,
      dto.roles,
      dto.tenantId,
    );

    // Publish creation event for other services to react (e.g., notification service sends welcome email)
    const eventPayload: UserCreatedPayload = {
      userId,
      email: dto.email,
      displayName: dto.displayName,
      roles: dto.roles,
    };

    const event = KafkaProducerService.createEvent(eventPayload, {
      triggeredBy: 'auth-service',
      tribeId: dto.tribeId,
    });

    try {
      await this.kafkaProducer.publish(KafkaTopic.USER_ACCOUNT_CREATED, event, userId);
    } catch (error) {
      // Log but don't fail the user creation — the user exists in Descope already.
      // A reconciliation process should handle the missed event.
      this.logger.error(
        `Failed to publish user.account.created for ${userId}: ${(error as Error).message}`,
      );
    }

    return {
      userId,
      email: dto.email,
      roles: dto.roles,
    };
  }

  /**
   * Handle user deletion — revoke sessions and clean up.
   * Called by the Kafka consumer when user.account.deleted is received.
   */
  async handleUserDeletion(userId: string): Promise<void> {
    try {
      await this.descopeProvider.revokeUserSessions(userId);
      this.logger.log(`Sessions revoked for deleted user ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to revoke sessions for deleted user ${userId}: ${(error as Error).message}`,
      );
      throw new HttpException(
        'Failed to process user deletion',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
