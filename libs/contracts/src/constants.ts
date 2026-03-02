/**
 * Platform-wide constants shared across all services and tribes.
 */

/** Header names used for internal platform communication */
export const PLATFORM_HEADERS = {
  API_KEY: 'x-platform-api-key',
  USER_ID: 'x-user-id',
  USER_EMAIL: 'x-user-email',
  USER_ROLES: 'x-user-roles',
  TRIBE_ID: 'x-tribe-id',
  EVENT_ID: 'x-event-id',
  SOURCE_SERVICE: 'x-source-service',
  TIMESTAMP: 'x-timestamp',
  CORRELATION_ID: 'x-correlation-id',
} as const;

/** Metadata keys used with NestJS SetMetadata */
export const METADATA_KEYS = {
  IS_PUBLIC: 'isPublic',
  ROLES: 'roles',
} as const;

/** Default Kafka client configuration values */
export const KAFKA_DEFAULTS = {
  CONNECTION_TIMEOUT: 10_000,
  REQUEST_TIMEOUT: 30_000,
  RETRY_COUNT: 5,
  INITIAL_RETRY_TIME: 300,
} as const;
