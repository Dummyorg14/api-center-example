import { Injectable, OnModuleInit, OnModuleDestroy, Logger, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Producer, ProducerRecord, RecordMetadata, SASLOptions } from 'kafkajs';
import { v4 as uuidv4 } from 'uuid';
import { KafkaTopic, PlatformEvent, PLATFORM_HEADERS } from '@platform/contracts';
import { PLATFORM_KAFKA_OPTIONS, PlatformKafkaModuleOptions } from './kafka.interfaces';

/**
 * KafkaProducerService wraps KafkaJS Producer with platform conventions.
 *
 * WHY a wrapper instead of using ClientKafka directly: We need to attach
 * platform headers (event ID, source service, timestamp) automatically on
 * every message. We also want typed publish methods that enforce our
 * PlatformEvent envelope shape, and centralized error handling with logging.
 */
@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaProducerService.name);
  private readonly kafka: Kafka;
  private readonly producer: Producer;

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

    this.producer = this.kafka.producer({
      allowAutoTopicCreation: false, // Topics must be pre-created — prevents accidental topic sprawl
      idempotent: true, // Exactly-once producer semantics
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

  async onModuleInit(): Promise<void> {
    try {
      await this.producer.connect();
      this.logger.log(`Kafka producer connected [clientId=${this.options.clientId}]`);
    } catch (error) {
      this.logger.error('Failed to connect Kafka producer', (error as Error).stack);
      // Re-throw so NestJS knows the module failed to initialize
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.producer.disconnect();
      this.logger.log('Kafka producer disconnected');
    } catch (error) {
      this.logger.error('Error disconnecting Kafka producer', (error as Error).stack);
    }
  }

  /**
   * Publish a typed event to a Kafka topic.
   *
   * @param topic  - Must come from KafkaTopic enum
   * @param event  - Must conform to PlatformEvent<T>
   * @param key    - Optional partition key (defaults to eventId for even distribution)
   */
  async publish<TPayload>(
    topic: KafkaTopic,
    event: PlatformEvent<TPayload>,
    key?: string,
  ): Promise<RecordMetadata[]> {
    const messageKey = key ?? event.eventId;

    const record: ProducerRecord = {
      topic,
      messages: [
        {
          key: messageKey,
          value: JSON.stringify(event),
          headers: {
            [PLATFORM_HEADERS.EVENT_ID]: event.eventId,
            [PLATFORM_HEADERS.SOURCE_SERVICE]: this.options.clientId,
            [PLATFORM_HEADERS.TIMESTAMP]: event.timestamp,
            ...(event.meta.correlationId
              ? { [PLATFORM_HEADERS.CORRELATION_ID]: event.meta.correlationId }
              : {}),
          },
        },
      ],
    };

    try {
      const metadata = await this.producer.send(record);
      this.logger.debug(
        `Published event [topic=${topic}] [eventId=${event.eventId}] [key=${messageKey}]`,
      );
      return metadata;
    } catch (error) {
      this.logger.error(
        `Failed to publish event [topic=${topic}] [eventId=${event.eventId}]: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  /**
   * Helper to build a PlatformEvent envelope with auto-generated eventId and timestamp.
   */
  static createEvent<TPayload>(
    payload: TPayload,
    meta: { triggeredBy: string; tribeId: string; correlationId?: string },
    version = 1,
  ): PlatformEvent<TPayload> {
    return {
      eventId: uuidv4(),
      timestamp: new Date().toISOString(),
      version,
      meta,
      payload,
    };
  }
}
