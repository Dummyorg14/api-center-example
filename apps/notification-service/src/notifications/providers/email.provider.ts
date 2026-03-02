import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';
import {
  NotificationProvider,
  NotificationParams,
  NotificationResult,
} from './notification-provider.interface';

/**
 * EmailProvider sends emails via a configurable provider.
 *
 * Currently uses a structured log output as the delivery mechanism.
 * In production, replace the send() body with your email SDK call
 * (SendGrid, SES, Postmark, etc.) — the interface stays the same.
 */
@Injectable()
export class EmailProvider implements NotificationProvider {
  readonly type = 'email' as const;
  private readonly logger = new Logger(EmailProvider.name);
  private readonly fromAddress: string;

  constructor(private readonly configService: ConfigService) {
    this.fromAddress = this.configService.get<string>(
      'EMAIL_FROM_ADDRESS',
      'noreply@platform.internal',
    );
  }

  async send(params: NotificationParams): Promise<NotificationResult> {
    const deliveryId = uuidv4();

    // In production, this is where you'd call SendGrid/SES/Postmark
    // For now, we log the full email payload for development and testing
    this.logger.log(
      JSON.stringify({
        action: 'SEND_EMAIL',
        deliveryId,
        from: this.fromAddress,
        to: params.to,
        subject: params.subject ?? '(no subject)',
        bodyLength: params.body.length,
        templateId: params.templateId,
        hasTemplateData: !!params.templateData,
      }),
    );

    // Simulate async delivery
    return {
      deliveryId,
      status: 'sent',
    };
  }
}
