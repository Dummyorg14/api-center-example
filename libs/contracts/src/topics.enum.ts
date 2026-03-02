/**
 * Kafka topic enum following {domain}.{entity}.{action} convention.
 *
 * WHY an enum instead of string constants: enums give us a single source of truth
 * for topic names, TypeScript autocompletion, and refactoring safety. Every consumer
 * and producer in the platform MUST reference these — never hardcode a topic string.
 */
export enum KafkaTopic {
  // ──────────────── User Domain ────────────────
  USER_ACCOUNT_CREATED = 'user.account.created',
  USER_ACCOUNT_UPDATED = 'user.account.updated',
  USER_ACCOUNT_DELETED = 'user.account.deleted',
  USER_ROLE_ASSIGNED = 'user.role.assigned',
  USER_SESSION_REVOKED = 'user.session.revoked',

  // ──────────────── Order Domain ────────────────
  ORDER_PAYMENT_PROCESSED = 'order.payment.processed',
  ORDER_PAYMENT_FAILED = 'order.payment.failed',
  ORDER_CREATED = 'order.order.created',
  ORDER_CANCELLED = 'order.order.cancelled',

  // ──────────────── Logistics Domain ────────────────
  LOGISTICS_SHIPMENT_DISPATCHED = 'logistics.shipment.dispatched',
  LOGISTICS_SHIPMENT_DELIVERED = 'logistics.shipment.delivered',
  LOGISTICS_SHIPMENT_RETURNED = 'logistics.shipment.returned',

  // ──────────────── Inventory Domain ────────────────
  INVENTORY_STOCK_UPDATED = 'inventory.stock.updated',
  INVENTORY_STOCK_DEPLETED = 'inventory.stock.depleted',
  INVENTORY_REORDER_TRIGGERED = 'inventory.reorder.triggered',

  // ──────────────── Notification Domain ────────────────
  NOTIFICATION_EMAIL_SENT = 'notification.email.sent',
  NOTIFICATION_SMS_SENT = 'notification.sms.sent',
  NOTIFICATION_PUSH_SENT = 'notification.push.sent',
  NOTIFICATION_DELIVERY_FAILED = 'notification.delivery.failed',
}
