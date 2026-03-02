import {
  SendNotificationRequestDto,
  SendNotificationResponseDto,
} from '@platform/contracts';
import { HttpClient } from '../http-client';

/**
 * NotificationsNamespace provides typed methods for the notification service.
 * Accessed via `platform.notifications.send(payload)`.
 */
export class NotificationsNamespace {
  constructor(private readonly http: HttpClient) {}

  /**
   * Send a notification (email, SMS, or push).
   * Calls POST /internal/notifications/send on the notification service.
   */
  async send(payload: SendNotificationRequestDto): Promise<SendNotificationResponseDto> {
    return this.http.post<SendNotificationResponseDto>('/internal/notifications/send', payload);
  }

  /**
   * Convenience: send an email.
   */
  async sendEmail(
    to: string,
    subject: string,
    body: string,
  ): Promise<SendNotificationResponseDto> {
    return this.send({ type: 'email', to, subject, body });
  }

  /**
   * Convenience: send an SMS.
   */
  async sendSms(to: string, body: string): Promise<SendNotificationResponseDto> {
    return this.send({ type: 'sms', to, body });
  }

  /**
   * Convenience: send a push notification.
   */
  async sendPush(
    to: string,
    title: string,
    body: string,
  ): Promise<SendNotificationResponseDto> {
    return this.send({ type: 'push', to, subject: title, body });
  }
}
