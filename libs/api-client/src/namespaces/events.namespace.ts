import { Kafka, Producer, RecordMetadata, ProducerRecord } from 'kafkajs';
import { v4 as uuidv4 } from 'uuid';
import {
  KafkaTopic,
  PlatformEvent,
  PlatformEventMeta,
  PLATFORM_HEADERS,
  UserCreatedPayload,
  OrderPaymentProcessedPayload,
} from '@platform/contracts';
import { PlatformClientConfig } from '../platform-client.config';

/**
 * EventsNamespace provides typed methods for publishing events to the Kafka event bus.
 * Accessed via `platform.events.publish(topic, payload)`.
 */
export class EventsNamespace {
  private readonly kafka: Kafka;
  private readonly producer: Producer;
  private readonly clientId: string;
  private connected = false;

  constructor(private readonly config: PlatformClientConfig) {
    this.clientId = config.kafka.clientId ?? config.kafka.groupId;

    this.kafka = new Kafka({
      clientId: this.clientId,
      brokers: config.kafka.brokers,
      ssl: config.kafka.ssl ?? false,
      sasl: config.kafka.sasl,
      connectionTimeout: 10_000,
      requestTimeout: 30_000,
      retry: { retries: 5, initialRetryTime: 300 },
    });

    this.producer = this.kafka.producer({
      allowAutoTopicCreation: false,
      idempotent: true,
    });
  }

  /**
   * Ensure the producer is connected. Called lazily on first publish.
   */
  async connect(): Promise<void> {
    if (!this.connected) {
      await this.producer.connect();
      this.connected = true;
    }
  }

  /**
   * Disconnect the producer. Call this during application shutdown.
   */
  async disconnect(): Promise<void> {
    if (this.connected) {
      await this.producer.disconnect();
      this.connected = false;
    }
  }

  /**
   * Publish a typed event to a Kafka topic.
   */
  async publish<TPayload>(
    topic: KafkaTopic,
    payload: TPayload,
    meta: Pick<PlatformEventMeta, 'triggeredBy' | 'tribeId'>,
    key?: string,
  ): Promise<RecordMetadata[]> {
    await this.connect();

    const event: PlatformEvent<TPayload> = {
      eventId: uuidv4(),
      timestamp: new Date().toISOString(),
      version: 1,
      meta: { ...meta },
      payload,
    };

    const record: ProducerRecord = {
      topic,
      messages: [
        {
          key: key ?? event.eventId,
          value: JSON.stringify(event),
          headers: {
            [PLATFORM_HEADERS.EVENT_ID]: event.eventId,
            [PLATFORM_HEADERS.SOURCE_SERVICE]: this.clientId,
            [PLATFORM_HEADERS.TIMESTAMP]: event.timestamp,
          },
        },
      ],
    };

    return this.producer.send(record);
  }

  // ──────────────── Named Event Helpers ────────────────

  /**
   * Publish a user.account.created event.
   */
  async publishUserCreated(
    payload: UserCreatedPayload,
    meta: Pick<PlatformEventMeta, 'triggeredBy' | 'tribeId'>,
  ): Promise<RecordMetadata[]> {
    return this.publish(KafkaTopic.USER_ACCOUNT_CREATED, payload, meta, payload.userId);
  }

  /**
   * Publish an order.payment.processed event.
   */
  async publishOrderPaid(
    payload: OrderPaymentProcessedPayload,
    meta: Pick<PlatformEventMeta, 'triggeredBy' | 'tribeId'>,
  ): Promise<RecordMetadata[]> {
    return this.publish(KafkaTopic.ORDER_PAYMENT_PROCESSED, payload, meta, payload.orderId);
  }
}
