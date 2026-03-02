import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import {
  SendNotificationRequestDto,
  SendNotificationResponseDto,
  KafkaTopic,
  NotificationSentPayload,
} from '@platform/contracts';
import { KafkaProducerService } from '@platform/kafka';
import { NotificationProviderFactory } from './providers/provider.factory';

/**
 * NotificationService orchestrates notification delivery and event publishing.
 */
@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly providerFactory: NotificationProviderFactory,
    private readonly kafkaProducer: KafkaProducerService,
  ) {}

  /**
   * Send a notification via the appropriate provider and publish a delivery event.
   */
  async send(dto: SendNotificationRequestDto): Promise<SendNotificationResponseDto> {
    const notificationId = uuidv4();
    const provider = this.providerFactory.getProvider(dto.type);

    try {
      const result = await provider.send({
        to: dto.to,
        subject: dto.subject,
        body: dto.body,
        templateId: dto.templateId,
        templateData: dto.templateData,
      });

      // Publish success event
      const sentPayload: NotificationSentPayload = {
        notificationId,
        type: dto.type,
        to: dto.to,
        subject: dto.subject,
      };

      const topicMap = {
        email: KafkaTopic.NOTIFICATION_EMAIL_SENT,
        sms: KafkaTopic.NOTIFICATION_SMS_SENT,
        push: KafkaTopic.NOTIFICATION_PUSH_SENT,
      } as const;

      const event = KafkaProducerService.createEvent(sentPayload, {
        triggeredBy: 'notification-service',
        tribeId: 'platform',
      });

      try {
        await this.kafkaProducer.publish(topicMap[dto.type], event, notificationId);
      } catch (publishError) {
        // Log but don't fail — the notification was already sent
        this.logger.error(
          `Failed to publish notification event: ${(publishError as Error).message}`,
        );
      }

      return {
        notificationId,
        status: result.status === 'queued' ? 'queued' : 'sent',
      };
    } catch (error) {
      this.logger.error(
        `Failed to send ${dto.type} notification to ${dto.to}: ${(error as Error).message}`,
        (error as Error).stack,
      );

      // Publish failure event
      try {
        const failEvent = KafkaProducerService.createEvent(
          {
            notificationId,
            type: dto.type,
            to: dto.to,
            error: (error as Error).message,
          },
          { triggeredBy: 'notification-service', tribeId: 'platform' },
        );
        await this.kafkaProducer.publish(
          KafkaTopic.NOTIFICATION_DELIVERY_FAILED,
          failEvent,
          notificationId,
        );
      } catch (publishError) {
        this.logger.error(
          `Failed to publish delivery failure event: ${(publishError as Error).message}`,
        );
      }

      throw new HttpException(
        { message: `Failed to send ${dto.type} notification`, notificationId },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Send a templated email — convenience method for event-triggered notifications.
   */
  async sendPaymentConfirmation(
    email: string,
    orderId: string,
    amount: number,
    currency: string,
  ): Promise<void> {
    await this.send({
      type: 'email',
      to: email,
      subject: `Payment Confirmation — Order ${orderId}`,
      body: `Your payment of ${currency} ${amount.toFixed(2)} for order ${orderId} has been processed successfully.`,
    });
  }

  /**
   * Send welcome email to newly created users.
   */
  async sendWelcomeEmail(email: string, displayName: string): Promise<void> {
    await this.send({
      type: 'email',
      to: email,
      subject: 'Welcome to the Platform',
      body: `Hello ${displayName}, welcome to our platform! Your account has been created successfully.`,
    });
  }
}
