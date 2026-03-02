# API Center (Platform Shared Services)

A centralized Nx monorepo for platform-level backend capabilities shared across tribes:

- Unified API entry via gateway
- Authentication and user lifecycle management
- Notifications (email/SMS/push)
- Kafka-based event infrastructure
- Reusable internal SDK for tribe backends

---

## What this codebase does

This repository provides the **core platform backend layer** that tribe services integrate with rather than rebuilding common plumbing.

At a high level:

1. External/client traffic enters through the API Gateway.
2. Gateway validates auth and forwards to internal tribe endpoints.
3. Shared services (auth, notifications) handle platform concerns.
4. Cross-tribe communication flows through Kafka events.
5. Tribes integrate via the `@platform/api-client` SDK and shared contracts.

---

## Tech stack

- Node.js + TypeScript
- NestJS (apps + modules)
- Nx monorepo tooling
- KafkaJS for event bus integration
- Descope for authentication/user management
- ESLint for linting

Package manager baseline: `pnpm` via Corepack (`packageManager: pnpm@10.17.0`).

---

## Monorepo layout

### Applications (`apps/`)

- `api-gateway`
  - Public entrypoint service
  - Validates JWT/session context
  - Applies role checks
  - Proxies action-based requests to tribe internal endpoints
  - Default port: `3000`

- `auth-service`
  - Token validation endpoint(s)
  - User creation / role retrieval / auth lifecycle hooks
  - Integrates with Descope management APIs
  - Consumes/publishes auth-related events
  - Default port: `3010`

- `notification-service`
  - Sends email/SMS/push notifications
  - Provider abstraction with factory pattern
  - Consumes notification-relevant events
  - Default port: `3020`

### Libraries (`libs/`)

- `contracts`
  - Shared DTOs, constants, event interfaces, topic enums
  - Canonical shared types across all apps/libs

- `kafka`
  - `PlatformKafkaModule`
  - Producer and consumer wrappers with platform conventions
  - Shared Kafka module options/injection tokens

- `platform-guards`
  - `PlatformContextGuard` for internal API-key and context validation
  - `RolesGuard` for role-based route access
  - Decorators (`Public`, `Roles`)

- `api-client`
  - Tribe-facing SDK for platform integration
  - Namespaces for auth, notifications, event publish/consume
  - Re-exports contracts so tribe apps consume one package

---

## Core architecture and flow

### 1) Request flow (HTTP)

- Client calls Gateway (`/api/...`)
- Gateway validates auth context (Descope + guards)
- Gateway forwards to tribe `internal/*` endpoints with platform headers
- Tribe services validate forwarded context with `PlatformContextGuard`

### 2) Event flow (Kafka)

- Services publish typed domain events using shared contracts/topic enums
- Consumer services subscribe by topic and process asynchronously
- Idempotency patterns are implemented where event replay/duplication matters

### 3) Shared contract-first model

- DTOs/interfaces/topics are centralized in `libs/contracts`
- Apps and libraries import these aliases:
  - `@platform/contracts`
  - `@platform/kafka`
  - `@platform/platform-guards`
  - `@platform/api-client`

---

## Getting started

## 1. Prerequisites

- Node.js 18+
- Corepack enabled (`corepack enable`)
- Kafka access for local/integration environments
- Descope project credentials (for auth flows)

## 2. Install dependencies

```bash
corepack pnpm install
```

## 3. Configure environment

Copy environment template:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Then fill required values in `.env` (notably `DESCOPE_*`, `PLATFORM_API_KEY`, and `KAFKA_*`).

---

## Running the services

### Run individual apps

```bash
corepack pnpm nx serve api-gateway
corepack pnpm nx serve auth-service
corepack pnpm nx serve notification-service
```

### Build all

```bash
corepack pnpm nx run-many --target=build --all
```

### Lint all

```bash
corepack pnpm nx run-many --target=lint --all
```

### Test all

```bash
corepack pnpm nx run-many --target=test --all
```

---

## NPM scripts (root)

Convenience scripts are available in `package.json`:

- `build`
- `build:gateway`
- `build:auth`
- `build:notifications`
- `build:client`
- `start:gateway`
- `start:auth`
- `start:notifications`
- `lint`
- `test`
- `publish:client`

---

## Environment variables (high-impact)

From `.env.example`, key groups include:

- General: `NODE_ENV`, `PORT`
- CORS: `CORS_ORIGINS`
- Descope: `DESCOPE_PROJECT_ID`, `DESCOPE_MANAGEMENT_KEY`
- Platform internal auth: `PLATFORM_API_KEY`
- Kafka: `KAFKA_BROKERS`, `KAFKA_SSL`, `KAFKA_SASL_*`, `KAFKA_GROUP_ID`, `KAFKA_CLIENT_ID`
- Gateway routing: `PLATFORM_GATEWAY_URL`, `TRIBE_*_URL`
- Notification providers: email/SMS/push provider credentials

---

## Build artifacts (`dist/`)

`dist/` contains generated output from TypeScript/Nx builds.

- Source code lives in `apps/` and `libs/`
- Runtime/publish artifacts are emitted to `dist/apps/*` and `dist/libs/*`
- `dist/` is generated and can be rebuilt from source

---

## Integration documentation

- Tribe integration playbook: `TRIBE_INTEGRATION.md`

That guide covers:

- Installing and using the platform client
- Protecting internal routes
- Publishing/consuming events
- Registering routes with gateway
- Troubleshooting integration issues

---

## Design principles

- Shared concerns centralized; tribe business logic stays in tribe services
- Contract-first development for safer cross-service change management
- Guard-based internal security model
- Event-driven cross-tribe communication over direct service coupling
- Monorepo consistency with Nx cacheable operations (`build`, `lint`, `test`)

---

## Notes for contributors

- Prefer adding shared DTO/event changes in `libs/contracts` first
- Keep gateway route definitions explicit and reviewable
- Use typed Kafka payloads and topic enums (avoid string literals)
- Validate with full build + lint before opening PRs
