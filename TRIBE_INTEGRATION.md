# Tribe Integration Guide

> **Audience**: Backend developers integrating their tribe's service with the Platform shared services.
> **Last Updated**: March 2026

---

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Step 1: Install the Platform Client](#step-1-install-the-platform-client)
4. [Step 2: Configure Environment Variables](#step-2-configure-environment-variables)
5. [Step 3: Register the NestJS Module](#step-3-register-the-nestjs-module)
6. [Step 4: Protect Your Internal Routes](#step-4-protect-your-internal-routes)
7. [Step 5: Use Platform Services](#step-5-use-platform-services)
8. [Step 6: Publish Events to Kafka](#step-6-publish-events-to-kafka)
9. [Step 7: Consume Events from Kafka](#step-7-consume-events-from-kafka)
10. [Step 8: Register Your Tribe Routes with the Gateway](#step-8-register-your-tribe-routes-with-the-gateway)
11. [Architecture Overview](#architecture-overview)
12. [API Reference](#api-reference)
13. [Troubleshooting](#troubleshooting)

---

## Overview

The Platform is a central monorepo that provides:

- **API Gateway** — single HTTP entry point for all tribes. Validates Descope JWTs and proxies requests to tribe internal endpoints.
- **Auth Service** — shared Descope-based auth (token validation, user management, role management).
- **Notification Service** — email, SMS, and push notifications.
- **Kafka Event Bus** — tribes communicate with each other via events, never via direct HTTP calls.
- **`@platform/client`** — NPM library you install to interact with all of the above.

**Key Principle**: Tribes never call each other directly. All cross-tribe communication goes through Kafka events or the API Gateway.

---

## Prerequisites

- Node.js 18+ and npm/pnpm/yarn
- NestJS 10+
- Access to the private GitHub Packages registry
- Your tribe's `PLATFORM_API_KEY` (get this from the Platform team)
- Kafka broker addresses

---

## Step 1: Install the Platform Client

Configure npm to use GitHub Packages for the `@platform` scope:

```bash
# .npmrc (in your repo root)
@platform:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

Install the package:

```bash
npm install @platform/client
```

This single package gives you:

- `PlatformClient` — standalone client class
- `PlatformClientModule` — NestJS dynamic module
- All shared TypeScript types, DTOs, Kafka topic enums, and event interfaces
- `PlatformContextGuard` and `RolesGuard` for protecting internal routes

---

## Step 2: Configure Environment Variables

Add these to your `.env` file:

```env
# Platform auth
PLATFORM_API_KEY=your-shared-secret-from-platform-team
PLATFORM_GATEWAY_URL=http://api-gateway:3000/api

# Kafka
KAFKA_BROKERS=broker1:9092,broker2:9092
KAFKA_GROUP_ID=tribe-payments-group
KAFKA_CLIENT_ID=tribe-payments
KAFKA_SSL=false
KAFKA_SASL_MECHANISM=
KAFKA_SASL_USERNAME=
KAFKA_SASL_PASSWORD=
```

---

## Step 3: Register the NestJS Module

In your root `AppModule`, import `PlatformClientModule`:

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PlatformClientModule } from '@platform/client';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PlatformClientModule.forRoot({ useEnv: true }), // Reads from ConfigService
  ],
})
export class AppModule {}
```

The `PlatformClient` is now injectable anywhere in your application.

---

## Step 4: Protect Your Internal Routes

The API Gateway forwards requests to your `/internal/*` endpoints. These must be protected to ensure only the gateway (and not random external callers) can reach them.

Import the guards module and apply `PlatformContextGuard`:

```typescript
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PlatformGuardsModule, PlatformContextGuard } from '@platform/client';

@Module({
  imports: [PlatformGuardsModule],
  providers: [
    {
      provide: APP_GUARD,
      useClass: PlatformContextGuard,
    },
  ],
})
export class InternalModule {}
```

Or apply it per-controller:

```typescript
import { Controller, UseGuards, Get, Req } from '@nestjs/common';
import { PlatformContextGuard, ValidatedUser } from '@platform/client';

@Controller('internal/shipments')
@UseGuards(PlatformContextGuard)
export class ShipmentsInternalController {
  @Get(':orderId/status')
  getStatus(@Req() req: Request & { user: ValidatedUser }) {
    // req.user is populated by PlatformContextGuard from forwarded headers
    const { userId, tribeId, roles } = req.user;
    return { orderId: req.params.orderId, status: 'shipped' };
  }
}
```

**What PlatformContextGuard does:**

1. Validates the `x-platform-api-key` header matches your `PLATFORM_API_KEY` env var
2. Reconstructs `req.user` from forwarded headers (`x-user-id`, `x-user-email`, `x-user-roles`, `x-tribe-id`)
3. Throws `401 Unauthorized` if the key is missing or invalid

---

## Step 5: Use Platform Services

### Validate a Token

```typescript
import { Injectable } from '@nestjs/common';
import { PlatformClient } from '@platform/client';

@Injectable()
export class MyService {
  constructor(private readonly platform: PlatformClient) {}

  async checkUser(token: string) {
    const user = await this.platform.auth.validate(token);
    console.log(user.userId, user.roles);
  }
}
```

### Send Notifications

```typescript
// Send an email
await this.platform.notifications.sendEmail(
  'user@example.com',
  'Order Shipped',
  'Your order #123 has been shipped!',
);

// Send an SMS
await this.platform.notifications.sendSms('+1234567890', 'Your code: 123456');

// Send a push notification
await this.platform.notifications.sendPush('device-token', 'New Message', 'You have a new message');

// Or use the generic send method
await this.platform.notifications.send({
  type: 'email',
  to: 'user@example.com',
  subject: 'Hello',
  body: 'World',
});
```

---

## Step 6: Publish Events to Kafka

**Rule: All topic strings must come from the `KafkaTopic` enum. Never hardcode topic strings.**

```typescript
import { Injectable } from '@nestjs/common';
import { PlatformClient, KafkaTopic, OrderPaymentProcessedPayload } from '@platform/client';

@Injectable()
export class PaymentService {
  constructor(private readonly platform: PlatformClient) {}

  async processPayment(orderId: string, amount: number) {
    // ... process payment logic ...

    // Publish event using named helper
    await this.platform.events.publishOrderPaid(
      {
        orderId,
        amount,
        currency: 'USD',
        paymentMethod: 'card',
        customerId: 'cust-123',
      },
      {
        triggeredBy: 'payments-api',
        tribeId: 'tribe-payments',
      },
    );

    // Or use the generic publish method for any topic
    await this.platform.events.publish(
      KafkaTopic.ORDER_CREATED,
      { orderId, customerId: 'cust-123', items: [], totalAmount: amount, currency: 'USD' },
      { triggeredBy: 'payments-api', tribeId: 'tribe-payments' },
      orderId, // optional partition key
    );
  }
}
```

### Event Envelope

Every event published through the platform follows this envelope:

```typescript
{
  eventId: "uuid-v4",        // Use for idempotency
  timestamp: "ISO-8601",     // When the event was created
  version: 1,                // Schema version — increment on breaking changes
  meta: {
    triggeredBy: "service",  // Who caused it
    tribeId: "tribe-name",   // Which tribe
  },
  payload: { ... }           // Your actual data
}
```

---

## Step 7: Consume Events from Kafka

**Rule: Every consumer MUST check `eventId` for idempotency before processing.**

```typescript
import { Injectable, OnModuleInit } from '@nestjs/common';
import { PlatformClient, KafkaTopic, PlatformEvent, StockDepletedPayload } from '@platform/client';

@Injectable()
export class InventoryConsumer implements OnModuleInit {
  private readonly processedEvents = new Set<string>();

  constructor(private readonly platform: PlatformClient) {}

  onModuleInit() {
    // Use named helper
    this.platform.consumers.onOrderPaid(async (event) => {
      if (this.processedEvents.has(event.eventId)) return; // Idempotency check!
      // ... reserve inventory ...
      this.processedEvents.add(event.eventId);
    });

    // Or use generic on() for any topic
    this.platform.consumers.on<StockDepletedPayload>(
      KafkaTopic.INVENTORY_STOCK_DEPLETED,
      async (event) => {
        if (this.processedEvents.has(event.eventId)) return;
        // ... handle stock depletion ...
        this.processedEvents.add(event.eventId);
      },
    );
  }
}
```

**Important**: Call `platform.consumers.start()` once after all handlers are registered. If using the NestJS module approach, do this in a service's `onModuleInit`:

```typescript
@Injectable()
export class ConsumerBootstrap implements OnModuleInit {
  constructor(private readonly platform: PlatformClient) {}

  async onModuleInit() {
    // Register all handlers first (in other services' constructors or onModuleInit)
    // Then start the consumer
    await this.platform.consumers.start();
  }
}
```

---

## Step 8: Register Your Tribe Routes with the Gateway

Your tribe exposes internal HTTP endpoints. The API Gateway needs to know about them to proxy requests.

**Contact the Platform team** to add your routes to the gateway's route registry. Provide:

1. **Action name** — follows `{tribe}.{verb}{Entity}` pattern (e.g., `logistics.getShipmentStatus`)
2. **Internal URL** — your service's internal endpoint with path params (e.g., `http://tribe-logistics:3001/internal/shipments/:orderId/status`)
3. **HTTP method** — GET, POST, PUT, PATCH, DELETE
4. **Required roles** (optional) — which roles can access this action

Example registration entry:

```typescript
'logistics.getShipmentStatus': {
  tribe: 'tribe-logistics',
  endpoint: 'http://tribe-logistics:3001/internal/shipments/:orderId/status',
  method: 'GET',
  description: 'Get shipment status by order ID',
}
```

**How clients call your endpoint through the gateway:**

```http
GET /api/gateway/logistics.getShipmentStatus?_p_orderId=order-123
Authorization: Bearer <descope-jwt>
```

The `_p_` prefix distinguishes path parameters from query parameters. The gateway resolves `:orderId` in the endpoint template with the provided value.

---

## Architecture Overview

```text
┌──────────────┐     HTTP + JWT      ┌─────────────────┐
│  Client App  │ ──────────────────► │   API Gateway    │
│  (Frontend)  │                     │  (Descope Auth)  │
└──────────────┘                     └────────┬────────┘
                                              │
                             Strips JWT, forwards with
                             x-platform-api-key + user headers
                                              │
                    ┌─────────────────────────┼─────────────────────────┐
                    ▼                         ▼                         ▼
          ┌─────────────────┐     ┌──────────────────┐     ┌───────────────────┐
          │ Tribe Logistics  │     │ Tribe Payments    │     │ Tribe Inventory    │
          │  /internal/*     │     │  /internal/*      │     │  /internal/*       │
          │ (PlatformGuard)  │     │ (PlatformGuard)   │     │ (PlatformGuard)    │
          └────────┬─────────┘     └────────┬──────────┘     └────────┬───────────┘
                   │                        │                         │
                   └────────────────────────┼─────────────────────────┘
                                            │
                                     ┌──────▼──────┐
                                     │    Kafka     │
                                     │  Event Bus   │
                                     └──────┬──────┘
                                            │
                              ┌─────────────┼─────────────┐
                              ▼             ▼             ▼
                        ┌──────────┐ ┌──────────┐ ┌──────────┐
                        │  Auth    │ │ Notif.   │ │  Other   │
                        │ Service  │ │ Service  │ │ Consumers│
                        └──────────┘ └──────────┘ └──────────┘
```

---

## API Reference

### HTTP Endpoints (via Gateway)

|Action|Method|Path|Description|
|---|---|---|---|
|Auth: Validate Token|POST|`/internal/auth/validate`|Validate a Descope JWT|
|Auth: Get User Roles|GET|`/internal/auoles/:userId`|Get roles for a user|
|Auth: Create User|POST|`/internal/auth/users`|Create a new user|
|Notifications: Send|POST|`/internal/noth/rtifications/send`|Send email/SMS/push|

### Kafka Topics

|Topic|Description|Payload Interface|
|---|---|---|
|`user.account.created`|New user provisioned|`UserCreatedPayload`|
|`user.account.updated`|User profile changed|`UserUpdatedPayload`|
|`user.account.deleted`|User account removed|`UserDeletedPayload`|
|`order.payment.processed`|Payment succeeded|`OrderPaymentProcessedPayload`|
|`order.payment.failed`|Payment failed|`OrderPaymentFailedPayload`|
|`order.order.created`|New order placed|`OrderCreatedPayload`|
|`logistics.shipment.dispatched`|Shipment sent out|`ShipmentDispatchedPayload`|
|`logistics.shipment.delivered`|Shipment delivered|`ShipmentDeliveredPayload`|
|`inventory.stock.updated`|Stock levels changed|`StockUpdatedPayload`|
|`inventory.stock.depleted`|Stock ran out|`StockDepletedPayload`|

All topic strings are in the `KafkaTopic` enum. **Never hardcode topic strings.**

---

## Troubleshooting

### "Missing platform API key" (401)

Your `PLATFORM_API_KEY` environment variable doesn't match what the gateway sends. Verify with the Platform team.

### "Cannot subscribe after consumer has started"

You're calling `.on()` or `.subscribe()` after `.start()`. Register all handlers before starting the consumer.

### Kafka connection refused

Check `KAFKA_BROKERS` is correct and the brokers are reachable from your network. If using SSL/SASL, ensure all credentials are set.

### Duplicate event processing

Every consumer must check `event.eventId` for idempotency. Use a Set, Map, or Redis to track processed IDs. The platform's built-in `IdempotencyService` handles this for platform services, but tribe consumers must implement their own.

### Gateway returns 404 for my action

Your route isn't registered in the gateway's route registry. Contact the Platform team with your action name, endpoint URL, and HTTP method.

---

## Questions?

Reach out on the **#platform-support** Slack channel or open an issue in the platform repository.
