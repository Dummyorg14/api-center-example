import { Injectable, OnModuleInit, OnModuleDestroy, Logger, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Consumer, EachMessagePayload, SASLOptions } from 'kafkajs';
import { KafkaTopic, PlatformEvent, PLATFORM_HEADERS } from '@platform/contracts';
import { PLATFORM_KAFKA_OPTIONS, PlatformKafkaModuleOptions } from './kafka.interfaces';

/**
 * Type for Kafka message handler callbacks.
 * The handler receives the deserialized event and the raw Kafka payload for access to
 * headers, partition info, etc. when needed.
 */
export type KafkaMessageHandler<TPayload = unknown> = (
  event: PlatformEvent<TPayload>,
  raw: EachMessagePayload,
) => Promise<void>;

/**
 * KafkaConsumerService manages topic subscriptions with structured error handling.
 *
 * WHY a dedicated consumer service: We need centralized subscription management,
 * structured logging on every message, and a single place to enforce that all
 * handlers receive a typed PlatformEvent. This also lets us add idempotency
 * utilities at the consumer level in the future.
 */
@Injectable()
export class KafkaConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private readonly kafka: Kafka;
  private readonly consumer: Consumer;
  private readonly handlers = new Map<string, KafkaMessageHandler>();
  private isRunning = false;

  constructor(
    @Inject(PLATFORM_KAFKA_OPTIONS) private readonly options: PlatformKafkaModuleOptions,
    private readonly configService: ConfigService,
  ) {
    const brokers = this.configService.get<string>('KAFKA_BROKERS', 'localhost:9092').split(',');
    const ssl = this.configService.get<string>('KAFKA_SSL', 'false') === 'true';
    const saslMechanism = this.configService.get<string>('KAFKA_SASL_MECHANISM', '');
    const saslUsername = this.configService.get<string>('KAFKA_SASL_USERNAME', '');
    const saslPassword = this.configService.get<string>('KAFKA_SASL_PASSWORD', '');

    const sasl = this.createSaslConfig(saslMechanism, saslUsername, saslPassword);

    this.kafka = new Kafka({
      clientId: this.options.clientId,
      brokers,
      ssl,
      sasl,
      connectionTimeout: 10_000,
      requestTimeout: 30_000,
      retry: {
        retries: 5,
        initialRetryTime: 300,
      },
    });

    this.consumer = this.kafka.consumer({
      groupId: this.options.groupId,
      // Earliest so new consumer groups don't miss events published before they started
      sessionTimeout: 30_000,
      heartbeatInterval: 3_000,
    });
  }

  private createSaslConfig(
    mechanism: string,
    username: string,
    password: string,
  ): SASLOptions | undefined {
    if (!mechanism) {
      return undefined;
    }

    switch (mechanism) {
      case 'plain':
        return { mechanism: 'plain', username, password };
      case 'scram-sha-256':
        return { mechanism: 'scram-sha-256', username, password };
      case 'scram-sha-512':
        return { mechanism: 'scram-sha-512', username, password };
      default:
        return undefined;
    }
  }

  /**
   * Register a handler for a specific Kafka topic. Must be called BEFORE onModuleInit
   * (i.e., in a module's onModuleInit or in a service constructor that depends on this).
   */
  subscribe<TPayload = unknown>(topic: KafkaTopic, handler: KafkaMessageHandler<TPayload>): void {
    if (this.isRunning) {
      // KafkaJS doesn't support subscribing after consumer.run() — this is a developer error
      throw new Error(
        `Cannot subscribe to ${topic} after consumer has started. Register handlers during module initialization.`,
      );
    }
    this.handlers.set(topic, handler as KafkaMessageHandler);
    this.logger.log(`Registered handler for topic [${topic}]`);
  }

  async onModuleInit(): Promise<void> {
    if (this.handlers.size === 0) {
      this.logger.warn('No Kafka handlers registered — consumer will not start');
      return;
    }

    try {
      await this.consumer.connect();
      this.logger.log(`Kafka consumer connected [groupId=${this.options.groupId}]`);

      // Subscribe to all registered topics
      const topics = Array.from(this.handlers.keys());
      for (const topic of topics) {
        await this.consumer.subscribe({ topic, fromBeginning: false });
      }

      // Start consuming
      await this.consumer.run({
        eachMessage: async (messagePayload: EachMessagePayload) => {
          await this.handleMessage(messagePayload);
        },
      });

      this.isRunning = true;
      this.logger.log(`Kafka consumer started, listening on [${topics.join(', ')}]`);
    } catch (error) {
      this.logger.error('Failed to start Kafka consumer', (error as Error).stack);
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.consumer.disconnect();
      this.logger.log('Kafka consumer disconnected');
    } catch (error) {
      this.logger.error('Error disconnecting Kafka consumer', (error as Error).stack);
    }
  }

  private async handleMessage(messagePayload: EachMessagePayload): Promise<void> {
    const { topic, partition, message } = messagePayload;
    const handler = this.handlers.get(topic);

    if (!handler) {
      this.logger.warn(`No handler for topic [${topic}] — skipping message`);
      return;
    }

    const eventId = message.headers?.[PLATFORM_HEADERS.EVENT_ID]?.toString() ?? 'unknown';

    try {
      const value = message.value?.toString();
      if (!value) {
        this.logger.warn(`Empty message on [${topic}] partition=${partition} — skipping`);
        return;
      }

      const event: PlatformEvent<unknown> = JSON.parse(value);

      this.logger.debug(
        `Processing [${topic}] eventId=${event.eventId} partition=${partition} offset=${message.offset}`,
      );

      await handler(event, messagePayload);

      this.logger.debug(`Processed [${topic}] eventId=${event.eventId}`);
    } catch (error) {
      // Log but don't rethrow — we commit the offset to avoid poison-pill infinite loops.
      // In production, you'd send this to a dead letter queue.
      this.logger.error(
        `Error processing [${topic}] eventId=${eventId}: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }
}
