import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { KafkaProducerService } from './kafka-producer.service';
import { KafkaConsumerService } from './kafka-consumer.service';
import { PLATFORM_KAFKA_OPTIONS, PlatformKafkaModuleOptions } from './kafka.interfaces';

/**
 * PlatformKafkaModule is a dynamic NestJS module that provides both producer
 * and consumer services with platform-standard configuration.
 *
 * Usage:
 *   PlatformKafkaModule.forRoot({ clientId: 'auth-service', groupId: 'auth-service-group' })
 *
 * WHY forRoot instead of forRootAsync: The clientId and groupId are static per
 * service — they don't change at runtime. Broker URLs and credentials are still
 * pulled from ConfigService (environment) at initialization time.
 */
@Module({})
export class PlatformKafkaModule {
  static forRoot(options: PlatformKafkaModuleOptions): DynamicModule {
    return {
      module: PlatformKafkaModule,
      imports: [
        ConfigModule, // Ensures ConfigService is available for broker/SASL config
      ],
      providers: [
        {
          provide: PLATFORM_KAFKA_OPTIONS,
          useValue: options,
        },
        KafkaProducerService,
        KafkaConsumerService,
      ],
      exports: [KafkaProducerService, KafkaConsumerService],
      global: false, // Explicitly not global — each service opts in by importing
    };
  }
}
