import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { KafkaTopic, UserDeletedPayload, PlatformEvent } from '@platform/contracts';
import { KafkaConsumerService } from '@platform/kafka';
import { AuthService } from './auth.service';
import { IdempotencyService } from './idempotency.service';

/**
 * UserEventConsumer listens to user-related Kafka events and triggers
 * auth-service actions in response.
 *
 * WHY a separate consumer class: Keeps event handling logic separate from
 * HTTP request handling. Each consumer class is responsible for one domain
 * of events, making it easy to test and reason about.
 */
@Injectable()
export class UserEventConsumer implements OnModuleInit {
  private readonly logger = new Logger(UserEventConsumer.name);

  constructor(
    private readonly kafkaConsumer: KafkaConsumerService,
    private readonly authService: AuthService,
    private readonly idempotency: IdempotencyService,
  ) {}

  /**
   * Register Kafka handlers during module initialization.
   * This must happen BEFORE the consumer starts (which is in KafkaConsumerService.onModuleInit).
   */
  onModuleInit(): void {
    this.kafkaConsumer.subscribe<UserDeletedPayload>(
      KafkaTopic.USER_ACCOUNT_DELETED,
      async (event) => {
        await this.handleUserDeleted(event);
      },
    );
  }

  /**
   * When a user account is deleted, revoke all their Descope sessions.
   * This ensures deleted users are immediately logged out everywhere.
   */
  private async handleUserDeleted(event: PlatformEvent<UserDeletedPayload>): Promise<void> {
    // Idempotency check — prevent double-processing
    if (this.idempotency.isDuplicate(event.eventId)) {
      this.logger.debug(`Skipping duplicate event ${event.eventId}`);
      return;
    }

    const { userId, email, reason } = event.payload;
    this.logger.log(
      `Processing user deletion: userId=${userId} email=${email} reason="${reason}" triggeredBy=${event.meta.triggeredBy}`,
    );

    try {
      await this.authService.handleUserDeletion(userId);
      // Mark as processed AFTER success — if it fails, we'll retry on next delivery
      this.idempotency.markProcessed(event.eventId);
      this.logger.log(`Successfully processed user deletion for ${userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to process user deletion for ${userId}: ${(error as Error).message}`,
        (error as Error).stack,
      );
      // Don't mark as processed — will be retried on next Kafka delivery
    }
  }
}
