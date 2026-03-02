import { PlatformClientConfig } from './platform-client.config';
import { HttpClient } from './http-client';
import { AuthNamespace } from './namespaces/auth.namespace';
import { NotificationsNamespace } from './namespaces/notifications.namespace';
import { EventsNamespace } from './namespaces/events.namespace';
import { ConsumersNamespace } from './namespaces/consumers.namespace';

/**
 * PlatformClient is the main entry point for tribe backends to interact
 * with the platform's shared services and Kafka event bus.
 *
 * Usage:
 *   const platform = new PlatformClient({
 *     apiKey: process.env.PLATFORM_API_KEY,
 *     gatewayUrl: process.env.PLATFORM_GATEWAY_URL,
 *     kafka: {
 *       brokers: process.env.KAFKA_BROKERS.split(','),
 *       groupId: 'tribe-payments',
 *     },
 *   });
 *
 *   // HTTP calls
 *   const user = await platform.auth.validate(token);
 *   await platform.notifications.sendEmail('user@example.com', 'Hello', 'World');
 *
 *   // Kafka publishing
 *   await platform.events.publishOrderPaid(payload, { triggeredBy: 'payments-api', tribeId: 'payments' });
 *
 *   // Kafka consuming
 *   platform.consumers.onUserCreated(async (event) => { ... });
 *   await platform.consumers.start();
 */
export class PlatformClient {
  /** Auth service methods (validate tokens, get roles) */
  readonly auth: AuthNamespace;
  /** Notification service methods (send email/SMS/push) */
  readonly notifications: NotificationsNamespace;
  /** Kafka producer methods (publish events) */
  readonly events: EventsNamespace;
  /** Kafka consumer methods (subscribe to events) */
  readonly consumers: ConsumersNamespace;

  private readonly httpClient: HttpClient;

  constructor(private readonly config: PlatformClientConfig) {
    this.httpClient = new HttpClient(config);
    this.auth = new AuthNamespace(this.httpClient);
    this.notifications = new NotificationsNamespace(this.httpClient);
    this.events = new EventsNamespace(config);
    this.consumers = new ConsumersNamespace(config);
  }

  /**
   * Gracefully shut down all connections (Kafka producer + consumer).
   * Call this in your application's shutdown hook.
   */
  async shutdown(): Promise<void> {
    await Promise.all([this.events.disconnect(), this.consumers.stop()]);
  }
}
