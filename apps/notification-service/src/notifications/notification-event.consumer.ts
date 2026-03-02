import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import {
  KafkaTopic,
  PlatformEvent,
  OrderPaymentProcessedPayload,
  UserCreatedPayload,
} from '@platform/contracts';
import { KafkaConsumerService } from '@platform/kafka';
import { NotificationService } from './notification.service';
import { IdempotencyService } from './idempotency.service';

/**
 * NotificationEventConsumer listens to platform events and triggers
 * automatic notifications.
 *
 * Each handler checks idempotency before processing to prevent
 * sending duplicate emails/SMS on Kafka redelivery.
 */
@Injectable()
export class NotificationEventConsumer implements OnModuleInit {
  private readonly logger = new Logger(NotificationEventConsumer.name);

  constructor(
    private readonly kafkaConsumer: KafkaConsumerService,
    private readonly notificationService: NotificationService,
    private readonly idempotency: IdempotencyService,
  ) {}

  onModuleInit(): void {
    // Subscribe to events that should trigger notifications
    this.kafkaConsumer.subscribe<OrderPaymentProcessedPayload>(
      KafkaTopic.ORDER_PAYMENT_PROCESSED,
      async (event) => {
        await this.handleOrderPaymentProcessed(event);
      },
    );

    this.kafkaConsumer.subscribe<UserCreatedPayload>(
      KafkaTopic.USER_ACCOUNT_CREATED,
      async (event) => {
        await this.handleUserCreated(event);
      },
    );
  }

  /**
   * order.payment.processed → send payment confirmation email to the customer.
   */
  private async handleOrderPaymentProcessed(
    event: PlatformEvent<OrderPaymentProcessedPayload>,
  ): Promise<void> {
    if (this.idempotency.isDuplicate(event.eventId)) {
      this.logger.debug(`Skipping duplicate payment processed event ${event.eventId}`);
      return;
    }

    const { orderId, amount, currency, customerId } = event.payload;
    this.logger.log(
      `Payment processed for order ${orderId}, sending confirmation to customer ${customerId}`,
    );

    try {
      // In a real system, you'd look up the customer's email from a user service.
      // For now, we use customerId as the email (tribes should include email in their events).
      await this.notificationService.sendPaymentConfirmation(
        customerId, // Assumes customerId is an email; in production, resolve via user lookup
        orderId,
        amount,
        currency,
      );
      this.idempotency.markProcessed(event.eventId);
    } catch (error) {
      this.logger.error(
        `Failed to send payment confirmation for order ${orderId}: ${(error as Error).message}`,
      );
    }
  }

  /**
   * user.account.created → send welcome email to the new user.
   */
  private async handleUserCreated(event: PlatformEvent<UserCreatedPayload>): Promise<void> {
    if (this.idempotency.isDuplicate(event.eventId)) {
      this.logger.debug(`Skipping duplicate user created event ${event.eventId}`);
      return;
    }

    const { email, displayName, userId } = event.payload;
    this.logger.log(`New user created: ${email} (${userId}), sending welcome email`);

    try {
      await this.notificationService.sendWelcomeEmail(email, displayName);
      this.idempotency.markProcessed(event.eventId);
    } catch (error) {
      this.logger.error(
        `Failed to send welcome email to ${email}: ${(error as Error).message}`,
      );
    }
  }
}
