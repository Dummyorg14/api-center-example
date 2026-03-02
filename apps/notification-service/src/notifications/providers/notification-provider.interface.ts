/**
 * NotificationProvider is the strategy interface for sending notifications.
 *
 * WHY a strategy pattern: Email, SMS, and push have fundamentally different
 * delivery mechanisms and provider SDKs. The strategy pattern lets us swap
 * providers (e.g., SendGrid → SES, Twilio → Vonage) without touching
 * business logic. Each provider is independently testable and deployable.
 */
export interface NotificationProvider {
  readonly type: 'email' | 'sms' | 'push';

  /**
   * Send a notification. Returns the external provider's delivery ID.
   * Throws on delivery failure.
   */
  send(params: NotificationParams): Promise<NotificationResult>;
}

export interface NotificationParams {
  readonly to: string;
  readonly subject?: string;
  readonly body: string;
  readonly templateId?: string;
  readonly templateData?: Record<string, unknown>;
}

export interface NotificationResult {
  readonly deliveryId: string;
  readonly status: 'sent' | 'queued';
}
