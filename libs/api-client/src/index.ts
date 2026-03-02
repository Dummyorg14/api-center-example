// @platform/client — The official SDK for tribe backends

export { PlatformClient } from './platform-client';
export { PlatformClientConfig } from './platform-client.config';
export { PlatformClientModule, PLATFORM_CLIENT, PlatformClientModuleConfig } from './platform-client.module';
export { AuthNamespace } from './namespaces/auth.namespace';
export { NotificationsNamespace } from './namespaces/notifications.namespace';
export { EventsNamespace } from './namespaces/events.namespace';
export { ConsumersNamespace, ConsumerHandler } from './namespaces/consumers.namespace';

// Re-export contracts so tribes don't need to install @platform/contracts separately
export {
  KafkaTopic,
  PlatformEvent,
  PlatformEventMeta,
  ValidatedUser,
  PLATFORM_HEADERS,
  METADATA_KEYS,
  // Event payloads
  UserCreatedPayload,
  UserUpdatedPayload,
  UserDeletedPayload,
  OrderPaymentProcessedPayload,
  OrderPaymentFailedPayload,
  OrderCreatedPayload,
  OrderCancelledPayload,
  ShipmentDispatchedPayload,
  ShipmentDeliveredPayload,
  StockUpdatedPayload,
  StockDepletedPayload,
  // DTOs
  ValidateTokenRequestDto,
  ValidateTokenResponseDto,
  SendNotificationRequestDto,
  SendNotificationResponseDto,
  HealthCheckResponseDto,
} from '@platform/contracts';
