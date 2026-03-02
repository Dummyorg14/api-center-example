import { Kafka, Consumer, EachMessagePayload } from 'kafkajs';
import {
  KafkaTopic,
  PlatformEvent,
  OrderPaymentProcessedPayload,
  UserCreatedPayload,
} from '@platform/contracts';
import { PlatformClientConfig } from '../platform-client.config';

export type ConsumerHandler<TPayload = unknown> = (
  event: PlatformEvent<TPayload>,
  raw: EachMessagePayload,
) => Promise<void>;

/**
 * ConsumersNamespace provides typed Kafka consumer methods for tribe backends.
 * Accessed via `platform.consumers.on(topic, handler)`.
 *
 * WHY a separate namespace from events: Publishing and consuming have different
 * lifecycles. Tribes may only produce events, only consume, or both. Keeping
 * them separate makes the API clearer and prevents accidental consumer creation.
 */
export class ConsumersNamespace {
  private readonly kafka: Kafka;
  private consumer: Consumer | null = null;
  private readonly handlers = new Map<string, ConsumerHandler>();
  private running = false;
  private readonly groupId: string;

  constructor(private readonly config: PlatformClientConfig) {
    this.groupId = config.kafka.groupId;

    this.kafka = new Kafka({
      clientId: config.kafka.clientId ?? config.kafka.groupId,
      brokers: config.kafka.brokers,
      ssl: config.kafka.ssl ?? false,
      sasl: config.kafka.sasl,
      connectionTimeout: 10_000,
      requestTimeout: 30_000,
      retry: { retries: 5, initialRetryTime: 300 },
    });
  }

  /**
   * Subscribe to a Kafka topic with a typed handler.
   * Must be called before start().
   */
  on<TPayload = unknown>(topic: KafkaTopic, handler: ConsumerHandler<TPayload>): void {
    if (this.running) {
      throw new Error(
        `Cannot subscribe to ${topic} after consumer has started. Call on() before start().`,
      );
    }
    this.handlers.set(topic, handler as ConsumerHandler);
  }

  // ──────────────── Named Consumer Helpers ────────────────

  /**
   * Subscribe to order.payment.processed events.
   */
  onOrderPaid(handler: ConsumerHandler<OrderPaymentProcessedPayload>): void {
    this.on(KafkaTopic.ORDER_PAYMENT_PROCESSED, handler);
  }

  /**
   * Subscribe to user.account.created events.
   */
  onUserCreated(handler: ConsumerHandler<UserCreatedPayload>): void {
    this.on(KafkaTopic.USER_ACCOUNT_CREATED, handler);
  }

  /**
   * Connect the consumer, subscribe to all registered topics, and start processing.
   * Call this once after all .on() registrations.
   */
  async start(): Promise<void> {
    if (this.handlers.size === 0) {
      return; // Nothing to consume
    }

    this.consumer = this.kafka.consumer({
      groupId: this.groupId,
      sessionTimeout: 30_000,
      heartbeatInterval: 3_000,
    });

    await this.consumer.connect();

    const topics = Array.from(this.handlers.keys());
    for (const topic of topics) {
      await this.consumer.subscribe({ topic, fromBeginning: false });
    }

    await this.consumer.run({
      eachMessage: async (messagePayload: EachMessagePayload) => {
        const { topic, message } = messagePayload;
        const handler = this.handlers.get(topic);
        if (!handler) return;

        try {
          const value = message.value?.toString();
          if (!value) return;
          const event: PlatformEvent<unknown> = JSON.parse(value);
          await handler(event, messagePayload);
        } catch (error) {
          // Log to stderr — tribes can wrap this with their own error handling
          console.error(
            `[PlatformClient] Error processing ${topic}: ${(error as Error).message}`,
          );
        }
      },
    });

    this.running = true;
  }

  /**
   * Disconnect the consumer. Call during application shutdown.
   */
  async stop(): Promise<void> {
    if (this.consumer) {
      await this.consumer.disconnect();
      this.consumer = null;
      this.running = false;
    }
  }
}
