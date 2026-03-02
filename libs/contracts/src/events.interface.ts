/**
 * Base envelope for every Kafka event in the platform.
 *
 * WHY a strict envelope: Guarantees every consumer can rely on the same shape,
 * enables idempotency via eventId, supports schema evolution via version, and
 * always carries provenance metadata so we can trace any event back to its source.
 */
export interface PlatformEventMeta {
  /** Service or user that triggered the event */
  readonly triggeredBy: string;
  /** Which tribe originated the event */
  readonly tribeId: string;
  /** Optional correlation ID for distributed tracing */
  readonly correlationId?: string;
}

export interface PlatformEvent<TPayload> {
  /** UUID v4 — consumers MUST use this for idempotency checks */
  readonly eventId: string;
  /** ISO-8601 timestamp of when the event was created */
  readonly timestamp: string;
  /** Schema version number — increment on breaking changes */
  readonly version: number;
  /** Provenance metadata */
  readonly meta: PlatformEventMeta;
  /** The actual domain data */
  readonly payload: TPayload;
}

// ──────────────── User Events ────────────────

export interface UserCreatedPayload {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly roles: readonly string[];
}

export interface UserUpdatedPayload {
  readonly userId: string;
  readonly changes: Record<string, unknown>;
}

export interface UserDeletedPayload {
  readonly userId: string;
  readonly email: string;
  /** Reason for deletion — audit requirement */
  readonly reason: string;
}

export interface UserRoleAssignedPayload {
  readonly userId: string;
  readonly roles: readonly string[];
  readonly previousRoles: readonly string[];
}

export interface UserSessionRevokedPayload {
  readonly userId: string;
  readonly sessionIds: readonly string[];
}

// ──────────────── Order Events ────────────────

export interface OrderPaymentProcessedPayload {
  readonly orderId: string;
  readonly amount: number;
  readonly currency: string;
  readonly paymentMethod: string;
  readonly customerId: string;
}

export interface OrderPaymentFailedPayload {
  readonly orderId: string;
  readonly amount: number;
  readonly currency: string;
  readonly reason: string;
  readonly customerId: string;
}

export interface OrderCreatedPayload {
  readonly orderId: string;
  readonly customerId: string;
  readonly items: readonly { productId: string; quantity: number; unitPrice: number }[];
  readonly totalAmount: number;
  readonly currency: string;
}

export interface OrderCancelledPayload {
  readonly orderId: string;
  readonly customerId: string;
  readonly reason: string;
}

// ──────────────── Logistics Events ────────────────

export interface ShipmentDispatchedPayload {
  readonly shipmentId: string;
  readonly orderId: string;
  readonly carrier: string;
  readonly trackingNumber: string;
  readonly estimatedDelivery: string;
}

export interface ShipmentDeliveredPayload {
  readonly shipmentId: string;
  readonly orderId: string;
  readonly deliveredAt: string;
  readonly signedBy?: string;
}

export interface ShipmentReturnedPayload {
  readonly shipmentId: string;
  readonly orderId: string;
  readonly reason: string;
}

// ──────────────── Inventory Events ────────────────

export interface StockUpdatedPayload {
  readonly productId: string;
  readonly warehouseId: string;
  readonly previousQuantity: number;
  readonly newQuantity: number;
}

export interface StockDepletedPayload {
  readonly productId: string;
  readonly warehouseId: string;
}

export interface ReorderTriggeredPayload {
  readonly productId: string;
  readonly warehouseId: string;
  readonly suggestedQuantity: number;
}

// ──────────────── Notification Events ────────────────

export interface NotificationSentPayload {
  readonly notificationId: string;
  readonly type: 'email' | 'sms' | 'push';
  readonly to: string;
  readonly subject?: string;
}

export interface NotificationDeliveryFailedPayload {
  readonly notificationId: string;
  readonly type: 'email' | 'sms' | 'push';
  readonly to: string;
  readonly error: string;
}

// ──────────────── Convenience type aliases ────────────────

export type UserCreatedEvent = PlatformEvent<UserCreatedPayload>;
export type UserUpdatedEvent = PlatformEvent<UserUpdatedPayload>;
export type UserDeletedEvent = PlatformEvent<UserDeletedPayload>;
export type UserRoleAssignedEvent = PlatformEvent<UserRoleAssignedPayload>;
export type UserSessionRevokedEvent = PlatformEvent<UserSessionRevokedPayload>;
export type OrderPaymentProcessedEvent = PlatformEvent<OrderPaymentProcessedPayload>;
export type OrderPaymentFailedEvent = PlatformEvent<OrderPaymentFailedPayload>;
export type OrderCreatedEvent = PlatformEvent<OrderCreatedPayload>;
export type OrderCancelledEvent = PlatformEvent<OrderCancelledPayload>;
export type ShipmentDispatchedEvent = PlatformEvent<ShipmentDispatchedPayload>;
export type ShipmentDeliveredEvent = PlatformEvent<ShipmentDeliveredPayload>;
export type ShipmentReturnedEvent = PlatformEvent<ShipmentReturnedPayload>;
export type StockUpdatedEvent = PlatformEvent<StockUpdatedPayload>;
export type StockDepletedEvent = PlatformEvent<StockDepletedPayload>;
export type ReorderTriggeredEvent = PlatformEvent<ReorderTriggeredPayload>;
export type NotificationSentEvent = PlatformEvent<NotificationSentPayload>;
export type NotificationDeliveryFailedEvent = PlatformEvent<NotificationDeliveryFailedPayload>;
