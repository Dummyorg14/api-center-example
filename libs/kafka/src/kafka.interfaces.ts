/**
 * Configuration interface for PlatformKafkaModule.forRoot().
 * All sensitive values are pulled from ConfigService at runtime.
 */
export interface PlatformKafkaModuleOptions {
  /** Kafka client ID — typically the service name */
  readonly clientId: string;
  /** Consumer group ID — unique per service instance */
  readonly groupId: string;
}

/** Injection token for the kafka module options */
export const PLATFORM_KAFKA_OPTIONS = Symbol('PLATFORM_KAFKA_OPTIONS');
