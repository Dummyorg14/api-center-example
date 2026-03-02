import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';
import {
  NotificationProvider,
  NotificationParams,
  NotificationResult,
} from './notification-provider.interface';

/**
 * SmsProvider sends SMS messages via a configurable provider.
 *
 * Replace the send() body with Twilio/Vonage/AWS SNS SDK call in production.
 */
@Injectable()
export class SmsProvider implements NotificationProvider {
  readonly type = 'sms' as const;
  private readonly logger = new Logger(SmsProvider.name);
  private readonly fromNumber: string;

  constructor(private readonly configService: ConfigService) {
    this.fromNumber = this.configService.get<string>('SMS_FROM_NUMBER', '+10000000000');
  }

  async send(params: NotificationParams): Promise<NotificationResult> {
    const deliveryId = uuidv4();

    this.logger.log(
      JSON.stringify({
        action: 'SEND_SMS',
        deliveryId,
        from: this.fromNumber,
        to: params.to,
        bodyLength: params.body.length,
      }),
    );

    return {
      deliveryId,
      status: 'sent',
    };
  }
}
