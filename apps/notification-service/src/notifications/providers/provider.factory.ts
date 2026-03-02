import { Injectable, BadRequestException } from '@nestjs/common';
import { NotificationProvider } from './notification-provider.interface';
import { EmailProvider } from './email.provider';
import { SmsProvider } from './sms.provider';
import { PushProvider } from './push.provider';

/**
 * NotificationProviderFactory selects the correct provider strategy
 * based on the notification type.
 *
 * WHY a factory: Decouples the notification service from knowing which
 * concrete provider handles which type. New providers (e.g., in-app notifications)
 * are added by creating a new class and registering it here.
 */
@Injectable()
export class NotificationProviderFactory {
  private readonly providers: Map<string, NotificationProvider>;

  constructor(
    private readonly emailProvider: EmailProvider,
    private readonly smsProvider: SmsProvider,
    private readonly pushProvider: PushProvider,
  ) {
    this.providers = new Map<string, NotificationProvider>([
      ['email', this.emailProvider],
      ['sms', this.smsProvider],
      ['push', this.pushProvider],
    ]);
  }

  /**
   * Get the provider for a notification type.
   * Throws BadRequestException if the type is not supported.
   */
  getProvider(type: 'email' | 'sms' | 'push'): NotificationProvider {
    const provider = this.providers.get(type);
    if (!provider) {
      throw new BadRequestException(`Unsupported notification type: ${type}`);
    }
    return provider;
  }
}
