import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';
import {
  NotificationProvider,
  NotificationParams,
  NotificationResult,
} from './notification-provider.interface';

/**
 * PushProvider sends push notifications via a configurable provider.
 *
 * Replace the send() body with Firebase FCM / APNs / OneSignal SDK call in production.
 */
@Injectable()
export class PushProvider implements NotificationProvider {
  readonly type = 'push' as const;
  private readonly logger = new Logger(PushProvider.name);

  constructor(private readonly configService: ConfigService) {
    // Push provider configuration would go here (API keys, project IDs, etc.)
  }

  async send(params: NotificationParams): Promise<NotificationResult> {
    const deliveryId = uuidv4();

    this.logger.log(
      JSON.stringify({
        action: 'SEND_PUSH',
        deliveryId,
        to: params.to, // device token or user ID
        title: params.subject ?? '(no title)',
        bodyLength: params.body.length,
      }),
    );

    return {
      deliveryId,
      status: 'queued', // Push is typically async
    };
  }
}
