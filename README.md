# HexaBlock API — one backend for every variant

[![CI](https://github.com/hexablock-ucab/hexablock-api/actions/workflows/ci.yml/badge.svg)](https://github.com/hexablock-ucab/hexablock-api/actions/workflows/ci.yml)
[![Tests: unit, integration, contract](https://img.shields.io/badge/tests-unit%20%7C%20integration%20%7C%20contract-blue)](https://github.com/hexablock-ucab/hexablock-api/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![Node.js](https://img.shields.io/badge/node-%3E%3D22-5FA04E?logo=nodedotjs&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)
![OpenAPI](https://img.shields.io/badge/OpenAPI-3.1-6BA539?logo=openapiinitiative&logoColor=white)

> Semester project — _Desarrollo de Software_, Universidad Católica Andrés Bello (UCAB), 2026-2.
> Team: Valentina Maza · Ali Dahouk · Eduard Velasco — see [Team](#team).

> **Project status:** delivered and deployed at https://hexablock-api-200z.onrender.com/api/v1. The nine business endpoints of the contract and the two health probes work for the four variants (Hexa Lines, Hexa Merge, Hexa Fit, Hexa Sort), and every pull request passes the quality gates of [CONTRIBUTING.md](CONTRIBUTING.md). Production is deployed by the CI itself, only after the checks pass ([ADR-0007](docs/adr/0007-deployment-provider.md), [Deployment](#deployment)). Not implemented, by decision: refresh tokens ([ADR-0008](docs/adr/0008-offline-sync.md)) and a cache for the leaderboards (see [AOP](#aop)). Known limit: the free Render tier sleeps after idle time, so the first request can take 30–50 seconds; a keep-alive monitor reduces it.

## Contents

- [Description](#description)
- [Features](#features)
- [Quick start](#quick-start)
- [Architecture](#architecture)
  - [Clean Architecture layers](#clean-architecture-layers)
  - [Class diagram](#class-diagram)
  - [Data model](#data-model)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Setup and run](#setup-and-run)
- [Running Tests](#running-tests)
  - [Test-driven development: what the history shows](#test-driven-development-what-the-history-shows)
- [API Overview](#api-overview)
  - [Endpoints](#endpoints)
  - [Example: end to end with curl](#example-end-to-end-with-curl)
- [Generic Engine](#generic-engine)
  - [A level file](#a-level-file)
- [Adding a variant](#adding-a-variant)
  - [A variant without levels (endless, like Hexa Lines)](#a-variant-without-levels-endless-like-hexa-lines)
  - [A variant with levels (like Hexa Fit and Hexa Sort)](#a-variant-with-levels-like-hexa-fit-and-hexa-sort)
- [Design Patterns](#design-patterns)
  - [Decorator](#decorator)
  - [Strategy (validators by `gameId`)](#strategy-validators-by-gameid)
  - [Strategy configured as data (`VariantStatsConfig`)](#strategy-configured-as-data-variantstatsconfig)
  - [Adapter](#adapter)
  - [Repository and named constructors](#repository-and-named-constructors)
- [SOLID Principles](#solid-principles)
  - [Single Responsibility: `LoggingUseCaseDecorator`](#single-responsibility-loggingusecasedecorator)
  - [Open/Closed: `LevelValidatorRegistry`](#openclosed-levelvalidatorregistry)
  - [Liskov Substitution: any `IUseCase` can be decorated](#liskov-substitution-any-iusecase-can-be-decorated)
  - [Interface Segregation: `TokenIssuer` and `TokenVerifier`](#interface-segregation-tokenissuer-and-tokenverifier)
  - [Dependency Inversion: `SyncProgressUseCase`](#dependency-inversion-syncprogressusecase)
- [AOP](#aop)
- [Deployment](#deployment)
  - [CI-gated deployment (`deploy` job)](#ci-gated-deployment-deploy-job)
  - [Verified Render configuration](#verified-render-configuration)
  - [Environment variables](#environment-variables)
- [Documentation](#documentation)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [AI Usage Documentation](#ai-usage-documentation)
- [Contributing](#contributing)
- [Team](#team)
- [Credits](#credits)
- [License](#license)

## Description

REST API of [HexaBlock Suite](https://github.com/hexablock-ucab/hexablock-app): user accounts with JWT, progress sync, global leaderboards and level definitions for the four game variants. `gameId` is a dimension of one generic model, so a new variant needs configuration, not new endpoints or tables ([Generic Engine](#generic-engine), [Adding a variant](#adding-a-variant)).

Stack: NestJS, TypeScript, PostgreSQL with Prisma, and Argon2id for passwords ([ADR-0002](docs/adr/0002-nestjs-and-postgresql.md)). The contract is the OpenAPI 3.1 document [docs/openapi.yaml](docs/openapi.yaml), written first and served as Swagger UI at `/api/docs` ([ADR-0004](docs/adr/0004-contract-first-generic-gameid-model.md)).

## Features

Each feature, the endpoints that serve it and where it lives in `src/` (module and folder). Requirement IDs are in [docs/requirements.md](docs/requirements.md).

| Feature                                          | Endpoints                                                                   | Where it lives                                                                                                                                                                              | Requirements  |
| ------------------------------------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Player accounts (Argon2id password hashes)       | `POST /auth/register`, `POST /auth/login`                                   | module `accounts`: use cases in `src/modules/accounts/application/use-cases/`, controller in `interface-adapters/controllers/auth.controller.ts`                                            | FR-20, NFR-06 |
| JWT authentication and roles (`PLAYER`, `ADMIN`) | every route marked Bearer in [Endpoints](#endpoints)                        | `JwtAuthGuard` in `src/modules/accounts/interface-adapters/guards/`, exported by `src/modules/accounts/index.ts`; token and hashing adapters in `src/modules/accounts/frameworks/security/` | FR-20, NFR-06 |
| Progress for every variant and offline sync      | `GET /progress`, `PUT /progress/sync`                                       | module `progress`: `PlayerProgress` aggregate in `src/modules/progress/domain/`, `SyncProgressUseCase` in `application/use-cases/`                                                          | FR-12, FR-21  |
| Global and per-level leaderboards                | `GET /leaderboards/{gameId}`, `GET /leaderboards/{gameId}/levels/{levelId}` | module `progress`: ranking read models in `src/modules/progress/application/leaderboards/`, `leaderboards.controller.ts`                                                                    | FR-13, FR-22  |
| Level definitions: public download, ADMIN edits  | `GET /levels`, `POST /levels`, `PUT /levels/{levelId}`                      | module `levels`: `LevelDefinition` and the validator per `gameId` in `src/modules/levels/domain/`, use cases in `application/use-cases/`                                                    | FR-14, FR-23  |
| Health probes (liveness and readiness)           | `GET /health`, `GET /health/ready`                                          | `src/shared/interface-adapters/controllers/health.controller.ts`, database probe in `src/shared/frameworks/database/`                                                                       | ADR-0007      |
| Logging, error policy and authorization aspects  | all routes                                                                  | decorators in `src/shared/application/decorators/` (see [AOP](#aop))                                                                                                                        | C-08          |
| Interactive documentation (Swagger UI)           | `/api/docs`                                                                 | `src/shared/frameworks/openapi/load-openapi-document.ts` serves [docs/openapi.yaml](docs/openapi.yaml)                                                                                      | FR-24         |

## Quick start

Needs Node.js 22 or later and a PostgreSQL 16 database ([Getting Started](#getting-started) has every step and a Docker command for the database).

```bash
cp .env.example .env       # then set DATABASE_URL, DIRECT_URL, JWT_SECRET and ADMIN_*
npm ci                     # installs dependencies and git hooks
npm run db:migrate:deploy  # applies the SQL migrations
npm run db:seed            # seeds the four variants, their levels and the first ADMIN
npm run start:dev          # API at http://localhost:3000/api/v1, Swagger UI at /api/docs
npm test                   # unit tests; no database needed
```

Or try the deployed API: `curl https://hexablock-api-200z.onrender.com/api/v1/health` ([end-to-end example](#example-end-to-end-with-curl)).

## Architecture

Clean Architecture (Martin, 2017) inside NestJS, organized by module first and by layer inside each module ([ADR-0003](docs/adr/0003-clean-architecture-in-nestjs.md)). The framework, the database and HTTP stay in the two outer layers. One deployable service with three business modules (C-29):

| Module   | Folder                 | Owns                                                                                                          |
| -------- | ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| Accounts | `src/modules/accounts` | Users, registration, sign-in and roles (`users`)                                                              |
| Progress | `src/modules/progress` | Progress sync and the leaderboards (`game_progress`, `level_progress`)                                        |
| Levels   | `src/modules/levels`   | Level definitions and the level-schema validator per `gameId` (`levels`, `games`)                             |
| Shared   | `src/shared`           | The generic use-case interface, the aspects, common value objects, the error filter, Prisma and configuration |

### Clean Architecture layers

The four concentric layers with the real classes of each module in its sector, the ports on the border between the use cases and the adapters, the adapters that realize them, the aspects and the tests as the outer ring. Every box has a line (realization, composition, association, the technology it uses, the module that wires it) and every dependency points to the center.

[![Clean Architecture layers](docs/diagrams/clean-architecture.png)](docs/diagrams/clean-architecture.png)

Sources: [SVG](docs/diagrams/clean-architecture.svg) · [draw.io](docs/diagrams/clean-architecture.drawio). The notation and how the diagrams are generated: [docs/diagrams/README.md](docs/diagrams/README.md).

Each module and `src/shared` have the same four layers. The dependency rule says that source code points inward only, so a layer may import the ones above it in this table and nothing below:

| Layer                   | Folder in each module | Contains, with real files                                                                                                                                                                                                                                                                                                                                                                                                | Must not                                                                                                                                                                                                                   |
| ----------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Entities             | `domain/`             | Aggregates and value objects with their rules: `modules/progress/domain/player-progress.ts`, `modules/accounts/domain/user-account.ts`, `shared/domain/game-id.ts`, `shared/domain/variant-stats-config.ts`. Domain errors (`shared/domain/domain-error.ts`) and the Strategy that validates each variant's levels (`modules/levels/domain/validators/`).                                                                | Import any other layer, NestJS, Prisma, Express, JWT or hashing libraries; know HTTP; read the clock or draw ids (they are injected); contain a branch on a specific `gameId` outside `modules/levels/domain/validators/`. |
| 2. Use cases            | `application/`        | One class per use case (`modules/progress/application/use-cases/sync-progress.use-case.ts`) and its input port (`.../ports/input/sync-progress.port.ts`); the output ports it needs (`.../ports/progress-repository.ts`, `shared/application/ports/clock.ts`); the aspects (`shared/application/decorators/`).                                                                                                           | Import `interface-adapters/` or `frameworks/`, NestJS, Prisma, Express or JWT and hashing libraries; decide a business rule (the aggregate does); call the logger (an aspect does); branch on a `gameId`.                  |
| 3. Interface adapters   | `interface-adapters/` | Controllers and strict DTO parsers (`modules/progress/interface-adapters/controllers/progress.controller.ts`, `.../dto/progress.dto.ts`), mappers, repository implementations (`.../repositories/prisma-progress.repository.ts`), cross-module adapters, the guard (`modules/accounts/interface-adapters/guards/jwt-auth.guard.ts`), the exception filter and the response envelope (`shared/interface-adapters/http/`). | Import `frameworks/`, directly or through a module entry; return an entity or an ORM row from a controller; hold a business rule.                                                                                          |
| 4. Frameworks & drivers | `frameworks/`         | The Nest modules that wire everything (`modules/progress/frameworks/progress.module.ts`), the Prisma client (`shared/frameworks/database/prisma.service.ts`), configuration, the Argon2id and JWT implementations (`modules/accounts/frameworks/security/`), the OpenAPI document served as Swagger.                                                                                                                     | Hold business or application logic: it only creates and connects the inner objects and adapts a library to a port. It is the one layer that may import everything.                                                         |

`tool/check-architecture.mjs` checks, in the `pre-push` hook and in CI, the Dependency Rule in every module, that a module uses another one only through its `index.ts`, and the `gameId` rule.

Placements that are not obvious:

- **Composition root:** `src/main.ts` and `src/app.module.ts`; each module's `frameworks/` folder wires its plain use-case classes with factory providers (ADR-0003).
- **Module boundary:** another module uses `src/modules/<module>/index.ts`, which exports the input ports, their types and the guards. The Nest module and its tokens leave through `src/modules/<module>/frameworks/index.ts`, which only `app.module.ts` and the `*.module.ts` files import ([ADR-0003](docs/adr/0003-clean-architecture-in-nestjs.md), amended by [ADR-0010](docs/adr/0010-two-entries-per-module.md)).
- **Domain errors to HTTP:** one exception filter in `src/shared/interface-adapters` maps domain errors to status codes; the domain knows nothing about HTTP (ADR-0004).
- **Repository implementations and the ORM client:** the Prisma schema and client live in `src/shared/frameworks`; each module's repositories, in its `interface-adapters/`, convert Prisma models to domain objects and back (ADR-0002).
- **Who changes levels:** only a user with the ADMIN role, checked by the authorization aspect ([ADR-0006](docs/adr/0006-admin-only-level-changes.md)).
- **Domain model:** tactical DDD without strategic DDD ([ADR-0009](docs/adr/0009-tactical-ddd-in-the-api-domain.md)). Three aggregates (`UserAccount`, `PlayerProgress`, `LevelDefinition`), each changed only through its root and stored by its own repository; value objects where a concept has a rule of its own. The leaderboards are queries over the stored progress, not aggregates.

### Class diagram

Every class, interface and port of `src/` in one UML 2.5 diagram: one band per Clean Architecture layer (domain at the top, so every line between bands points up), one container per module, the design patterns as notes and the instantiation of each generic as `«bind»`. Generated from [`docs/diagrams/class-model.json`](docs/diagrams/class-model.json), which a CI check compares with the code in both directions.

[![Class diagram](docs/diagrams/class-diagram.png)](docs/diagrams/class-diagram.png)

Sources: [SVG](docs/diagrams/class-diagram.svg) (open it to zoom) · [draw.io](docs/diagrams/class-diagram.drawio).

### Data model

The PostgreSQL tables, one owner module each. Source: [er-diagram.puml](docs/diagrams/er-diagram.puml); the columns and queries are in [docs/domain-model.md](docs/domain-model.md).

[![Entity-relationship diagram](docs/diagrams/er-diagram.png)](docs/diagrams/er-diagram.png)

## Getting Started

### Prerequisites

- **Node.js:** `>=22` (verified on `v22.23.2`)
- **npm:** `10.x` (verified on `10.9.8`)
- **PostgreSQL 16** reachable from your machine: `start:dev` needs a real database (the tests do not, they run on an in-memory PostgreSQL). For example, with Docker:

```bash
docker run --name hexablock-db -e POSTGRES_PASSWORD=<choose-a-password> -e POSTGRES_DB=hexablock -p 5432:5432 -d postgres:16-alpine
```

### Setup and run

```bash
cp .env.example .env       # configure PORT, DATABASE_URL, DIRECT_URL, JWT_SECRET and ADMIN_* locally
npm ci                     # installs dependencies, generates Prisma client and sets up git hooks
npm run db:migrate:deploy  # applies SQL migrations to PostgreSQL
npm run db:seed            # seeds the 4 game variants, 25 levels and initial ADMIN account
npm run start:dev          # starts the API in watch mode at http://localhost:3000/api/v1
```

For the container above, `DATABASE_URL` and `DIRECT_URL` are both `postgresql://postgres:<the-password>@localhost:5432/hexablock`.

Once running:

- Liveness endpoint (no DB query): `GET http://localhost:3000/api/v1/health`
- Readiness endpoint (`SELECT 1` probe): `GET http://localhost:3000/api/v1/health/ready`
- Interactive OpenAPI documentation (Swagger UI): `http://localhost:3000/api/docs`
- Export validated OpenAPI spec to `dist/openapi.yaml`: `npm run openapi:export`

## Running Tests

```bash
npm test -- --coverage               # unit tests with coverage report (coverage/lcov.info)
npm run test:e2e                     # integration, endpoint and contract tests on in-memory PostgreSQL
npm run lint -- --max-warnings=0     # ESLint (zero warnings allowed)
npm run format:check                 # Prettier formatting check
npm run build                        # TypeScript / NestJS production build
npm run check:openapi                # Redocly OpenAPI 3.1 contract validation
node tool/check-architecture.mjs     # Clean Architecture import & gameId rules
node tool/check-test-names.mjs       # should_<result>_when_<condition> naming gate
node tool/check-readme.mjs           # README excerpts match the code; links, images, anchors resolve
node tool/check-coverage.mjs         # 90% minimum line coverage in domain and application
node tool/check-levels.mjs           # level JSON Schema and geometric checks
node tool/class-model/generate.mjs --check && node tool/class-model/check-code.mjs   # diagrams and code agree
node --test "tool/test/*.test.mjs"   # quality-gate tool tests
```

Every test is named `should_<expected_result>_when_<condition>` and has Arrange – Act – Assert blocks. Each test reads as a story through a Testing API (a class in `test/support/` that builds the system under test with its fakes), and Object Mothers build the domain objects (Test → Testing API → Object Mother, [AGENTS.md §5](AGENTS.md#5-tests)):

- **Unit:** aggregates through their roots, and use cases with every port replaced by an in-memory fake. Tests check the saved state, not the calls.
- **Integration:** use cases with the real repositories on PostgreSQL in memory (PGlite), created by the production migrations.
- **Endpoints:** `supertest` against the running API, including the `gameId` filter, validation errors and authorization.
- **Contract:** `test/e2e/openapi-contract.e2e-spec.ts` validates every request, every response and every example against `docs/openapi.yaml` (C-26). `hexablock-app` validates its HTTP adapters against a CI-synced copy of the same file.

### Test-driven development: what the history shows

- **Specified first.** Every substantial change starts with Given–When–Then specs (`S1`, `S2`, …) in its task document in [odd/tasks/](odd/tasks/), each linked to requirement IDs, before any code is written.
- **Tests with the code.** Every rule is covered by a behavior test, and a pull request does not merge if CI fails.
- **Red first, from 2026-12-09.** The first modules were merged as one commit per pull request, so their history does not show whether the test or the code came first, and this README does not claim it. From the corrections of 2026-12-09 on, each change of behavior starts with a failing `test(...)` commit and then the `fix` or `refactor`, and the failing output is written in the task log: [0018](odd/tasks/0018-class-and-layer-diagrams.md) (checks of the diagram generator), [0019](odd/tasks/0019-input-ports-and-boundaries.md) (input ports and the architecture rules) and [0020](odd/tasks/0020-player-progress-aggregate.md) (the `PlayerProgress` aggregate).

## API Overview

### Endpoints

> Production: https://hexablock-api-200z.onrender.com/api/v1. Base path: `/api/v1`. Full schemas, ranking rules (`RANK-1`–`RANK-3`), response envelopes (`FR-25`) and examples live in [docs/openapi.yaml](docs/openapi.yaml) (served as Swagger UI at `/api/docs`, `FR-24`). Contract-first rules: [ADR-0004](docs/adr/0004-contract-first-generic-gameid-model.md).

This table is read from [docs/openapi.yaml](docs/openapi.yaml); the contract tests keep that file and the running API in step. Every error body uses the error envelope of `FR-25`; a Bearer route needs the header `Authorization: Bearer <accessToken>`.

| Method | Path                                      | Auth             | What it does                                                    | Success | Errors                                   | Requirement     |
| ------ | ----------------------------------------- | ---------------- | --------------------------------------------------------------- | ------- | ---------------------------------------- | --------------- |
| `GET`  | `/health`                                 | Public           | Check API liveness                                              | `200`   | `500`                                    | ADR-0007        |
| `GET`  | `/health/ready`                           | Public           | Check API and database readiness                                | `200`   | `503`                                    | ADR-0007        |
| `POST` | `/auth/register`                          | Public           | Register a new player account                                   | `201`   | `400`, `409`, `500`                      | FR-20, NFR-06   |
| `POST` | `/auth/login`                             | Public           | Sign in with email and password                                 | `200`   | `400`, `401`, `500`                      | FR-20, NFR-06   |
| `GET`  | `/progress`                               | Bearer           | Get the signed-in user's progress                               | `200`   | `400`, `401`, `404`, `500`               | FR-21           |
| `PUT`  | `/progress/sync`                          | Bearer           | Merge and synchronize progress for one variant                  | `200`   | `400`, `401`, `404`, `500`               | FR-12, FR-21    |
| `GET`  | `/leaderboards/{gameId}`                  | Public           | Get global leaderboard for a variant                            | `200`   | `400`, `404`, `500`                      | FR-13, FR-22    |
| `GET`  | `/leaderboards/{gameId}/levels/{levelId}` | Public           | Get per-level leaderboard for a level-based variant             | `200`   | `400`, `404`, `500`                      | FR-13, FR-22    |
| `GET`  | `/levels`                                 | Public           | List level definitions for public download and incremental sync | `200`   | `400`, `404`, `500`                      | FR-14, FR-23    |
| `POST` | `/levels`                                 | Bearer (`ADMIN`) | Create a new level definition (ADMIN only)                      | `201`   | `400`, `401`, `403`, `409`, `500`        | FR-23, ADR-0006 |
| `PUT`  | `/levels/{levelId}`                       | Bearer (`ADMIN`) | Update an existing level definition (ADMIN only)                | `200`   | `400`, `401`, `403`, `404`, `409`, `500` | FR-23, ADR-0006 |

### Example: end to end with curl

The deployed API is on the free Render tier: after an idle period the first request can take 30–50 seconds ([Troubleshooting](#troubleshooting)). Replace the placeholders; never paste a real password or token into a shared file. The response bodies below are the examples of the contract.

```bash
API=https://hexablock-api-200z.onrender.com/api/v1

# 1. Register (201). Keep the accessToken of the response.
curl -s -X POST "$API/auth/register" -H 'Content-Type: application/json' \
  -d '{"email": "<your-email>", "username": "<your-username>", "password": "<choose-a-password>"}'

# 2. Sign in later (200): the same body shape, without the username.
curl -s -X POST "$API/auth/login" -H 'Content-Type: application/json' \
  -d '{"email": "<your-email>", "password": "<your-password>"}'

TOKEN=<accessToken from the response>

# 3. Sync a result of an endless variant (200): the server keeps the better one.
curl -s -X PUT "$API/progress/sync" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"gameId": "hexa-lines", "stats": {"score": 4250}, "achievedAt": "2026-11-28T17:40:00.000Z"}'

# 4. Read the global leaderboard (200, public, paginated).
curl -s "$API/leaderboards/hexa-lines?limit=50&offset=0"
```

Register and sign in answer with the same envelope (`201` and `200`):

```json
{
  "success": true,
  "data": {
    "user": {
      "userId": "550e8400-e29b-41d4-a716-446655440000",
      "email": "player@example.com",
      "username": "hexa_master",
      "role": "PLAYER"
    },
    "accessToken": "<JWT>",
    "tokenType": "Bearer",
    "expiresIn": 604800
  },
  "meta": { "timestamp": "2026-11-28T18:00:00.000Z" }
}
```

The sync answers with the merged progress of that variant:

```json
{
  "success": true,
  "data": {
    "gameId": "hexa-lines",
    "progressMode": "ENDLESS",
    "stats": { "score": 5100 },
    "achievedAt": "2026-11-27T11:15:00.000Z"
  },
  "meta": { "timestamp": "2026-11-28T18:00:00.000Z" }
}
```

The leaderboard answers with ranked entries and a `pagination` block:

```json
{
  "success": true,
  "data": {
    "gameId": "hexa-lines",
    "progressMode": "ENDLESS",
    "entries": [
      {
        "rank": 1,
        "userId": "550e8400-e29b-41d4-a716-446655440000",
        "username": "hexa_master",
        "stats": { "score": 12480 },
        "achievedAt": "2026-11-26T14:20:00.000Z"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-11-28T18:00:00.000Z",
    "pagination": { "limit": 50, "offset": 0, "total": 2 }
  }
}
```

## Generic Engine

The API has one engine for all variants. A variant is data, not code: `gameId` is a value (`GameId`, a lowercase slug) that every use case, every endpoint and every table carries as a column, and the rules that differ per variant live in configuration (see [Adding a variant](#adding-a-variant)).

| Generic piece                                                                                                                                                            | Parameters and bounds                                                                                                                                                                                            | Who instantiates it                                                                                         | Why it is generic                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `IUseCase<TInput, TOutput>` (`src/shared/application/ports/use-case.ts`)                                                                                                 | `TInput`: what the use case needs; `TOutput`: what it returns. No bound.                                                                                                                                         | Each input port fixes both: `ISyncProgressUseCase extends IUseCase<SyncProgressInput, GameProgressOutput>`. | The three aspects wrap `IUseCase<TInput, TOutput>`, so one aspect serves every use case and every `gameId`.                  |
| `AuthorizingUseCaseDecorator<TInput, TOutput, TRole extends string>` and `decorateUseCase<TInput, TOutput, TRole extends string>` (`src/shared/application/decorators/`) | `TRole extends string`: the role names are strings, so the aspect can compare them with a `Set` and stays independent of the `Role` value object of `accounts`. Defaults to `ActorRole` (`'PLAYER' \| 'ADMIN'`). | `levels.module.ts` passes `allowedRoles: ['ADMIN']`.                                                        | The aspect needs one capability of the role (equality) and nothing else; the bound says exactly that.                        |
| `LeaderboardPage<TRow>` (`src/modules/progress/application/ports/leaderboard-query.ts`)                                                                                  | `TRow`: the row of one ranking. No bound.                                                                                                                                                                        | `LeaderboardQuery` fixes it for the three rankings (endless, level-based global, per level).                | The pagination (`rows`, `total`) is written once for the three kinds of row.                                                 |
| `VariantStatsConfig` (`src/shared/domain/variant-stats-config.ts`)                                                                                                       | Not a type parameter: it is a value object built from the `games.stats_config` JSON of each variant.                                                                                                             | Each row of `games`.                                                                                        | The allowed statistics, their ranges and the ranking order are data, so the merge rule and the ranking SQL are written once. |

Every use case is generic over `gameId` ([ADR-0004](docs/adr/0004-contract-first-generic-gameid-model.md)): `SyncProgressUseCase` asks the game catalog for the variant's progress mode and `VariantStatsConfig`, and the aggregate does the rest. `tool/check-architecture.mjs` fails the build if a `hexa-*` literal appears in the domain or the application outside the level validators.

`VariantStatsConfig` is the data that generalizes a variant. This is the entry of Hexa Sort in `prisma/seed.ts`:

`prisma/seed.ts`

```ts
  {
    gameId: 'hexa-sort',
    name: 'Hexa Sort',
    progressMode: 'LEVELS',
    statsConfig: {
      allowedStats: {
        stars: { required: true, min: 1, max: 3 },
        moves: { required: true, min: 1 },
        score: { required: false, min: 0 },
      },
      rankingOrder: [
        { key: 'stars', direction: 'DESC' },
        { key: 'moves', direction: 'ASC' },
      ],
```

Two executors read the same data: the comparison of the merge (`VariantStatsConfig.compare`) and the SQL of the leaderboards, built in `src/modules/progress/interface-adapters/repositories/prisma-leaderboard.query.ts` from the same criteria after validating every key and direction (`assertSafeStatKey`, `assertSafeDirection`). The client side of the same idea (the generic engine of the game) is documented in the app's [extensibility guide](https://github.com/hexablock-ucab/hexablock-app/blob/main/docs/EXTENSIBILITY.md).

### A level file

A level is one JSON file that [`docs/schemas/level.schema.json`](docs/schemas/level.schema.json) validates in the CI (`tool/check-levels.mjs`); the API stores it as one `LevelDefinition` and serves it unchanged at `GET /levels`. The sections that every variant shares come first, and the `payload` is the only part that depends on `gameId`. This is the first Hexa Fit level:

`levels/hexa-fit/hexa-fit-001.json`

```json
{
  "formatVersion": 1,
  "gameId": "hexa-fit",
  "levelId": "hexa-fit-001",
  "number": 1,
  "version": 2,
  "difficulty": 1,
  "board": {
    "topology": "hex",
    "shape": {
      "kind": "cells",
      "cells": [
        [0, 0],
        [1, 0],
        [1, -1],
        [0, -1],
        [-1, 0],
        [-1, 1],
        [0, 1]
      ]
    }
  },
  "payload": {
    "pieces": [
      {
        "cells": [
          [0, 0],
          [1, -1],
          [0, -1]
        ]
      },
      {
        "cells": [
          [0, 0],
          [0, 1],
          [1, 1],
          [2, 0]
        ]
      }
    ],
    "par": { "moves": 5, "seconds": 30 },
    "solution": [
      { "at": [0, 0], "rotation": 1 },
      { "at": [0, -1], "rotation": 1 }
    ]
  }
}
```

| Section                               | Meaning                                                                                                                                            |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `formatVersion`, `gameId`, `levelId`  | The format version, the variant that chooses the `payload`, and the stable identifier (`gameId`, a hyphen and the number in three digits)          |
| `number`, `version`, `difficulty`     | The place in the progression, an edit counter so that sync downloads only changed levels, and the designer's estimate from 1 to 5                  |
| `board`                               | The grid: `topology` and a `shape`, either `regular` with a `radius` or a list of `cells`                                                          |
| `payload` for `hexa-fit`              | The `pieces` to place, the `par` for moves and seconds that earn stars, and an optional `solution` that tests use to prove the level can be solved |
| `payload` for `hexa-sort` (next file) | The `goal`, the seeded `tray` that draws the stacks and the `moveThresholds`                                                                       |

A Hexa Sort level has the same shared sections and another payload:

`levels/hexa-sort/hexa-sort-001.json`

```json
{
  "formatVersion": 1,
  "gameId": "hexa-sort",
  "levelId": "hexa-sort-001",
  "number": 1,
  "version": 3,
  "difficulty": 1,
  "board": {
    "topology": "hex",
    "shape": {
      "kind": "regular",
      "radius": 2
    }
  },
  "payload": {
    "goal": 1,
    "tray": {
      "seed": 1007,
      "colors": ["red", "cyan", "green"],
      "stackSize": { "min": 1, "max": 4 }
    },
    "moveThresholds": [15, 10]
  }
}
```

Unknown fields are errors, so a typo never passes. The full field list and the rules that JSON Schema cannot check are in [docs/level-format.md](docs/level-format.md); to add a variant with levels see [Adding a variant](#adding-a-variant).

## Adding a variant

A fifth game needs configuration, never a new controller, table or use case (C-22, NFR-01). The two cases below list the real files. After each change, run the checks of [Running Tests](#running-tests).

### A variant without levels (endless, like Hexa Lines)

1. **One entry in `GAME_CATALOG_SEED`** in [`prisma/seed.ts`](prisma/seed.ts): `gameId` (a slug that matches `^[a-z][a-z0-9-]{1,31}$`), `name`, `progressMode: 'ENDLESS'` and its `statsConfig` (`allowedStats`, `rankingOrder`, `mergeTieBreakers`). The seed upserts it into the `games` table in every environment: locally with `npm run db:seed`, in production in the `deploy` job of the CI.
2. **Nothing else in `src/`.** Sync (`PUT /progress/sync`), `GET /progress` and the global leaderboard read the variant from the catalog.
3. **Contract and tests.** `GameId` in [`docs/openapi.yaml`](docs/openapi.yaml) is a slug open to new values; add the new variant to the list of built-in values in its description and to the examples you want. Add an endpoint test that stores data for the new `gameId` and for another variant and reads only the requested one back (see [Running Tests](#running-tests)).

### A variant with levels (like Hexa Fit and Hexa Sort)

Do the three steps above with `progressMode: 'LEVELS'` and a `globalRankingOrder` in the `statsConfig`, and then:

1. **A validator** in `src/modules/levels/domain/validators/`, a class that implements `LevelSchemaValidator` (`gameId()`, `validate(document)`, `uniquePayloadKey(document)`), like [`hexa-sort-level-validator.ts`](src/modules/levels/domain/validators/hexa-sort-level-validator.ts). It holds only the rules of the variant's payload that JSON Schema cannot express. Export it from [`src/modules/levels/domain/index.ts`](src/modules/levels/domain/index.ts).
2. **Register it** in the `LEVEL_VALIDATOR_REGISTRY` provider of [`src/modules/levels/frameworks/levels.module.ts`](src/modules/levels/frameworks/levels.module.ts), next to the two existing ones.
3. **A branch in the level schema**, [`docs/schemas/level.schema.json`](docs/schemas/level.schema.json): add the `gameId` to the `enum`, its `levelId` pattern, one `allOf` branch (`if` the `gameId` is the new one, `then` its payload) and the payload under `$defs`. [`docs/level-format.md`](docs/level-format.md) describes the format and the rules to document there.
4. **Level files** in `levels/<gameId>/<gameId>-001.json`, one per level, validated by the schema. `npm run db:seed` loads every folder of `levels/` and writes a level only when its `version` is greater than the stored one. `node tool/check-levels.mjs` checks the files in CI; it has one block of geometric rules per variant, so add the new variant's rules there.
5. **Tests**: unit tests of the validator through the registry, and an endpoint test that `POST /levels` with a level of the new variant is accepted for an ADMIN and rejected with `400` when a rule breaks.
6. **Documents**: the class model and its diagrams (`node tool/class-model/generate.mjs`), and this README if a pattern or a bound changes.

The aspects, the repositories, the leaderboards and the Prisma schema do not change.

## Design Patterns

One row per pattern the code implements. Each pattern has its code excerpt below, taken from the file named in its row; `node tool/check-readme.mjs` fails the pre-push hook and the CI when an excerpt differs from that file. The patterns that are not in the Gang of Four catalog, or that look like one and are not, are in their own rows so the table does not claim more than the code does.

| Pattern                                                                        | Category                           | Where                                                                                                                                                                                                                                                                                                                              | Why here                                                                                                                                                                             |
| ------------------------------------------------------------------------------ | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Decorator](#decorator)                                                        | Structural (GoF)                   | `src/shared/application/decorators/` (`AuthorizingUseCaseDecorator`, `ResilientUseCaseDecorator`, `LoggingUseCaseDecorator`, composed by `decorate-use-case.ts`)                                                                                                                                                                   | Implements the cross-cutting aspects (C-08) around `IUseCase<TInput, TOutput>` without coupling layer 2 to NestJS or to an AOP library (C-05).                                       |
| [Strategy](#strategy-validators-by-gameid)                                     | Behavioral (GoF)                   | `src/modules/levels/domain/validators/` (`LevelSchemaValidator`, `HexaFitLevelValidator`, `HexaSortLevelValidator`, `LevelValidatorRegistry`)                                                                                                                                                                                      | The payload rules of a level change per variant; the levels use cases stay generic and a new level-based variant adds one class and one registration (C-06, C-22).                   |
| [Strategy configured as data](#strategy-configured-as-data-variantstatsconfig) | Behavioral (GoF, data-driven)      | `src/shared/domain/variant-stats-config.ts`                                                                                                                                                                                                                                                                                        | The result comparison and the ranking order change per variant; they are read from `games.stats_config`, so no class per variant exists.                                             |
| [Adapter](#adapter)                                                            | Structural (GoF)                   | `modules/*/interface-adapters/repositories/` (`PrismaProgressRepository`, `PrismaUserRepository`, `PrismaLevelRepository`), `modules/progress/interface-adapters/adapters/` (`LevelsGameCatalogAdapter`, `LevelsLevelCatalogAdapter`, `AccountsUsernameDirectoryAdapter`), `Argon2PasswordHasher`, `JwtTokenIssuer`, `SystemClock` | Each one translates a port that layer 2 declares into a technology or into another module's input port: the mechanism of the dependency rule (Martin, 2017, chapter 22) and of C-31. |
| [Repository](#repository-and-named-constructors)                               | Tactical DDD (Evans; not GoF)      | `modules/*/application/ports/` (`UserRepository`, `ProgressRepository`, `LevelRepository`)                                                                                                                                                                                                                                         | One repository per aggregate, loading and saving the whole aggregate in one transaction ([ADR-0009](docs/adr/0009-tactical-ddd-in-the-api-domain.md)).                               |
| [Named constructors](#repository-and-named-constructors)                       | Idiom (**not** GoF Factory Method) | `PlayerProgress.empty/restore/fromSubmission`, `UserAccount.register/createAdmin/restore`, `LevelDefinition.create/restore`, `VariantStatsConfig.create/restore`                                                                                                                                                                   | A static method that names the intent of a construction and validates it. It does not let subclasses decide which class to create, so it is not the GoF pattern.                     |

### Decorator

Each aspect implements `IUseCase<TInput, TOutput>` and holds the `IUseCase` it wraps, so aspects stack. `decorateUseCase` builds the chain in a fixed order, from the use case outward: authorization, then retry and error translation, then logging.

`src/shared/application/decorators/decorate-use-case.ts`

```ts
let decorated: IUseCase<TInput, TOutput> = useCase;

if (options.authorization) {
  decorated = new AuthorizingUseCaseDecorator(decorated, options.authorization);
}

decorated = new ResilientUseCaseDecorator(decorated, options.resilience);

return new LoggingUseCaseDecorator(decorated, {
  useCaseName: options.useCaseName,
  logger: options.logger,
  clock: options.clock,
  extractMetadata: options.extractMetadata,
});
```

The authorization aspect is, by its function, a protection proxy: it has the same interface as the use case and decides whether to forward the call. The assignment accepts decorators or proxies (§3.5). Each `*.module.ts` applies `decorateUseCase` to every use case, so a new use case gets the aspects without any change in the aspect classes. See [AOP](#aop).

### Strategy (validators by `gameId`)

`LevelSchemaValidator` is the strategy; one class per level-based variant implements it, and `LevelValidatorRegistry` is the context that picks the strategy by `gameId`.

`src/modules/levels/domain/validators/level-schema-validator.ts`

```ts
export interface LevelSchemaValidator {
  gameId(): GameId;
  validate(document: LevelDocument): void;
  uniquePayloadKey(document: LevelDocument): string | null;
}
```

`src/modules/levels/domain/validators/level-validator-registry.ts`

```ts
  public validatorFor(gameId: GameId): LevelSchemaValidator {
    const validator = this.validatorsByGameId.get(gameId.value);
    if (!validator) {
      throw new GameNotFoundError(gameId.value);
    }
    return validator;
  }
```

`CreateLevelUseCase` and `UpdateLevelUseCase` call `validatorFor(gameId).validate(document)` and contain no variant condition. The Hexa Fit and Hexa Sort rules (`F1`–`F5`, `S1`–`S2` in [docs/level-format.md](docs/level-format.md)) live only in their strategy classes.

### Strategy configured as data (`VariantStatsConfig`)

The rule "which result is better" differs per variant (Hexa Fit ranks stars, then moves, then seconds; Hexa Lines ranks score). One class implements it and reads the criteria from the variant's configuration, so there is no subclass per variant. This is the same intent as Strategy (interchangeable algorithm chosen by the context) with the algorithm described by data.

`src/shared/domain/variant-stats-config.ts`

```ts
const primaryDelta = this.compareByCriteria(a.stats, b.stats, this.rankingCriteria);
if (primaryDelta !== 0) {
  return primaryDelta;
}

if (a.achievedAt.isBefore(b.achievedAt)) {
  return -1;
}
if (a.achievedAt.isAfter(b.achievedAt)) {
  return 1;
}
```

`PlayerProgress.mergeWith` uses this comparison to keep the better result, and the leaderboard query builds its `ORDER BY` from the same criteria.

### Adapter

An adapter implements a port declared in layer 2 and translates it to something else. `LevelsGameCatalogAdapter` implements the `GameCatalog` port of `progress` by calling the input port of `levels`, so `progress` never imports the internals of another module.

`src/modules/progress/interface-adapters/adapters/levels-game-catalog.adapter.ts`

```ts
export class LevelsGameCatalogAdapter implements GameCatalog {
  constructor(private readonly findGameUseCase: IFindGameUseCase) {}

  public async findById(gameId: GameId): Promise<GameCatalogEntry> {
    const game = await this.findGameUseCase.execute({ gameId });
    return {
      gameId: game.gameId,
      mode: game.mode,
      statsConfig: game.statsConfig,
    };
  }
}
```

If the database changes, only the adapters in `interface-adapters/repositories/`, the Prisma schema and the `*.module.ts` files change; the domain and the use cases do not (C-31).

### Repository and named constructors

A repository port loads and saves a whole aggregate. `syncWithLock` receives the merge as a function, so the rule stays in the domain while the adapter owns the transaction and the advisory lock.

`src/modules/progress/application/ports/progress-repository.ts`

```ts
  syncWithLock(
    context: SyncProgressLockContext,
    merge: (existing: PlayerProgress) => PlayerProgress,
  ): Promise<PlayerProgress>;
```

The adapter rebuilds the aggregate through a named constructor, so the model needs no setter and no empty constructor for the ORM:

`src/modules/progress/domain/player-progress.ts`

```ts
  public static empty(userId: UserId, gameId: GameId, mode: ProgressMode): PlayerProgress {
    return new PlayerProgress(userId, gameId, mode, null, new Map());
  }

  public static restore(input: RestorePlayerProgressInput): PlayerProgress {
    if (input.mode.isEndless() && input.levelResults.length > 0) {
      throw new ValidationError('Invalid progress state', [
```

## SOLID Principles

One example per principle, from code that exists in this repository.

### Single Responsibility: `LoggingUseCaseDecorator`

The class has one reason to change: how a use-case call is logged. It does not authorize, retry or decide business rules; each of those is another class.

`src/shared/application/decorators/logging-use-case.decorator.ts`

```ts
export class LoggingUseCaseDecorator<TInput, TOutput> implements IUseCase<TInput, TOutput> {
  private readonly useCaseName: string;
  private readonly logger: UseCaseLogger;
  private readonly clock: Clock;
  private readonly extractMetadata: MetadataExtractor<TInput> | undefined;

  constructor(
    private readonly inner: IUseCase<TInput, TOutput>,
    options: LoggingUseCaseOptions<TInput>,
  ) {
    this.useCaseName = options.useCaseName;
    this.logger = options.logger;
    this.clock = options.clock;
    this.extractMetadata = options.extractMetadata;
  }
```

### Open/Closed: `LevelValidatorRegistry`

A new level-based variant is added by writing a new `LevelSchemaValidator` and registering it; the registry, `CreateLevelUseCase` and `UpdateLevelUseCase` are not modified.

`src/modules/levels/frameworks/levels.module.ts`

```ts
    {
      provide: LEVEL_VALIDATOR_REGISTRY,
      useFactory: () =>
        new LevelValidatorRegistry([new HexaFitLevelValidator(), new HexaSortLevelValidator()]),
    },
```

### Liskov Substitution: any `IUseCase` can be decorated

Every decorator implements the same interface as the use case it wraps and honors its contract: it takes the same input, returns the same output or throws a domain error. The caller cannot tell a decorated use case from a plain one, and `decorateUseCase` returns an `IUseCase` for that reason.

`src/shared/application/ports/use-case.ts`

```ts
export interface IUseCase<TInput, TOutput> {
  execute(input: TInput): Promise<TOutput>;
}
```

`test/unit/shared/decorate-use-case.spec.ts` runs a composed use case through the three aspects and checks its output, its logs and the order in which the aspects act.

### Interface Segregation: `TokenIssuer` and `TokenVerifier`

Registration and sign-in only need to issue a token; the guard only needs to verify one. Two small ports let each client depend on the one operation it uses, even though one class implements both.

`src/modules/accounts/application/ports/token-issuer.ts`

```ts
export interface TokenIssuer {
  issue(account: UserAccount): Promise<IssuedAccessToken>;
}

export interface TokenVerifier {
  verify(token: string): Promise<VerifiedTokenPayload>;
}
```

`src/modules/accounts/frameworks/security/jwt-token-issuer.ts`

```ts
export class JwtTokenIssuer implements TokenIssuer, TokenVerifier {
```

### Dependency Inversion: `SyncProgressUseCase`

The use case, in layer 2, depends on the abstractions `GameCatalog`, `LevelCatalog`, `ProgressRepository` and `Clock`, which layer 2 itself declares. Prisma appears only in the adapter that `progress.module.ts` injects.

`src/modules/progress/application/use-cases/sync-progress.use-case.ts`

```ts
export class SyncProgressUseCase implements ISyncProgressUseCase {
  constructor(
    private readonly gameCatalog: GameCatalog,
    private readonly levelCatalog: LevelCatalog,
    private readonly progressRepository: ProgressRepository,
    private readonly clock: Clock,
  ) {}
```

`src/modules/progress/frameworks/progress.module.ts`

```ts
    {
      provide: PROGRESS_REPOSITORY,
      useFactory: (prisma: PrismaService) => new PrismaProgressRepository(prisma),
      inject: [PrismaService],
    },
```

## AOP

Cross-cutting concerns are implemented in pure TypeScript as three GoF Decorators over the generic `IUseCase<TInput, TOutput>` interface in `src/shared/application/decorators/`, with zero external AOP libraries and zero `@nestjs/*` imports in layer 2 (C-05, C-08, NFR-03):

1. **`AuthorizingUseCaseDecorator`** — extracts the authenticated actor (from `AuthenticatedInput` or a custom extractor) and enforces allowed roles (`PLAYER`, `ADMIN`), throwing `UnauthorizedError` (`UNAUTHORIZED`) or `ForbiddenError` (`FORBIDDEN`) before invoking the inner use case (ADR-0006).
2. **`ResilientUseCaseDecorator`** — retries transient failures up to `maxAttempts` when `isRetryable(error)` matches, rethrows `DomainError` unaltered without retrying, and translates non-domain failures through an injected translator or a safe generic `UnexpectedError` (`INTERNAL_ERROR`) that never leaks internal details.
3. **`LoggingUseCaseDecorator`** — measures execution duration through the `Clock` port, logs use-case name, duration in milliseconds, and outcome/error code through the `UseCaseLogger` port (implemented by `NestUseCaseLogger` in `src/shared/interface-adapters/logging/`), and recursively redacts sensitive keys (`password`, `passwordHash`, `token`, `accessToken`, `refreshToken`, `authorization`, `secret`, `cookie`) and `Bearer` values (NFR-06).

`decorateUseCase(...)` stacks them in a consistent outer-to-inner order: **`Logging → Resilience → Authorization → UseCase`** (omitting authorization on public use cases).

**Why Decorator:** each aspect implements the same generic use-case interface it wraps, so one aspect class serves every use case and every `gameId`, and aspects can be stacked in the composition root. NestJS interceptors and guards are framework features, not the SOLID-based strategy the assignment asks for, so they are not the AOP mechanism here ([ADR-0002](docs/adr/0002-nestjs-and-postgresql.md), [ADR-0003](docs/adr/0003-clean-architecture-in-nestjs.md)).

**Why no cache aspect:** a cache for the leaderboards would either be invalidated by another use case (sync changes every ranking) or show stale data to the player who just played, so the requirement does not justify it.

## Deployment

The API runs as a single modular NestJS web service on **Render (Free Web Service, HTTPS enforced automatically)** connected to a decoupled **Neon (Free tier) managed PostgreSQL** database ([ADR-0007](docs/adr/0007-deployment-provider.md), C-28, C-29, C-31, NFR-06f).

- **Production base URL:** `https://hexablock-api-200z.onrender.com/api/v1`
- **Interactive Swagger UI:** `https://hexablock-api-200z.onrender.com/api/docs`
- **Liveness probe (no SQL):** `GET https://hexablock-api-200z.onrender.com/api/v1/health`
- **Readiness probe (`SELECT 1`):** `GET https://hexablock-api-200z.onrender.com/api/v1/health/ready`

### CI-gated deployment (`deploy` job)

Production releases run behind CI in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) via the `deploy` job (`needs: [quality, commits, pr-title]`, concurrency group `deploy-production` with `cancel-in-progress: false`, GitHub environment `production`). It executes only on pushes to `main` (`push` to `refs/heads/main`) after `quality` passes (the PR-only `commits` and `pr-title` jobs are skipped on `push`):

1. Checks out `main`, sets up Node.js 22 with npm caching, and runs `npm ci` (triggering `postinstall` -> `prisma generate`).
2. Runs `npx prisma migrate deploy` against Neon using `DATABASE_URL` and `DIRECT_URL`.
3. Runs the idempotent seed (`npm run db:seed`) using `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD`.
4. Triggers Render via `POST` to `RENDER_DEPLOY_HOOK_URL`.
5. Waits 60 seconds for the Render rollout to start, then polls `GET https://hexablock-api-200z.onrender.com/api/v1/health/ready` every 15 seconds for up to 10 minutes, failing the job if HTTP `200` is not returned.

#### GitHub Actions `production` environment secrets

Configure these secrets in GitHub Settings -> Environments -> `production` (never commit real values to Git, NFR-06e):

| Secret                   | Used by step                       | Purpose                                                               |
| ------------------------ | ---------------------------------- | --------------------------------------------------------------------- |
| `DATABASE_URL`           | `prisma migrate deploy`, `db:seed` | Pooled Neon PostgreSQL TLS URL                                        |
| `DIRECT_URL`             | `prisma migrate deploy`            | Direct (non-pooled) Neon PostgreSQL TLS URL for migration locks       |
| `ADMIN_EMAIL`            | `npm run db:seed`                  | Email for the initial seeded `ADMIN` account (ADR-0006)               |
| `ADMIN_USERNAME`         | `npm run db:seed`                  | Public username for the initial seeded `ADMIN` account                |
| `ADMIN_PASSWORD`         | `npm run db:seed`                  | Password for the initial seeded `ADMIN` account (12–128 chars)        |
| `RENDER_DEPLOY_HOOK_URL` | Trigger Render deploy              | Private Render deploy hook URL invoked after migrations and seed pass |

### Verified Render configuration

| Setting               | Value                                   | Notes                                                                                                         |
| --------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Runtime               | Node.js `>=22`                          | Native Node runtime (supports `argon2` native bindings)                                                       |
| Branch                | `main`                                  | Matches the protected release branch                                                                          |
| **Auto-Deploy**       | `Off`                                   | Deploys are triggered exclusively by the CI `deploy` job via `RENDER_DEPLOY_HOOK_URL`                         |
| **Build Command**     | `npm ci --include=dev && npm run build` | Installs dev dependencies for `nest build` and runs `postinstall` (`prisma generate`)                         |
| **Start Command**     | `npm run start:prod`                    | Starts only `node dist/main` (migrations and seeding run earlier in CI so cold starts stay lean)              |
| **Health Check Path** | `/api/v1/health`                        | Lightweight liveness probe with no SQL query (post-deploy DB readiness is verified in CI via `/health/ready`) |

- **Idempotent deploys:** `npx prisma migrate deploy` applies only pending SQL migrations without schema drift, and `npm run db:seed` upserts the 4 game variants, updates bundled levels only when a file carries a strictly greater `version` (never overwriting higher-version `ADMIN` updates), and creates the initial `ADMIN` account only if absent.
- **Keep-alive monitor (ADR-0007):** **UptimeRobot** pings `GET https://hexablock-api-200z.onrender.com/api/v1/health` every **5 minutes** (no SQL query) to prevent Render free-tier spin-down without waking Neon or consuming Neon compute hours.

### Environment variables

Configure the runtime variables below in Render's **Environment** dashboard (never commit real secrets to Git, NFR-06e). `ADMIN_*` are consumed by `npm run db:seed` in the GitHub Actions `production` environment (and locally). For local development, copy `.env.example` to `.env` and fill in local values.

| Variable                         | Purpose                                                                                                 | Required   | Example / format (no real secrets)                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------- |
| `NODE_ENV`                       | Runtime environment (`development`, `production`, `test`)                                               | Yes (prod) | `production`                                                    |
| `PORT`                           | HTTP port the server listens on (injected automatically by Render; local default 3000)                  | Yes (prod) | `10000` (local default: `3000`)                                 |
| `DATABASE_URL`                   | Pooled PostgreSQL TLS connection string for Prisma runtime queries                                      | Yes        | `postgresql://<user>:<pass>@<pooler-host>/<db>?sslmode=require` |
| `DIRECT_URL`                     | Direct (non-pooled) PostgreSQL TLS connection string for `prisma migrate deploy`                        | Yes        | `postgresql://<user>:<pass>@<direct-host>/<db>?sslmode=require` |
| `JWT_SECRET`                     | High-entropy HMAC secret signing Bearer JWTs (min. 32 bytes; the API refuses to start without it)       | Yes        | `<generated-256-bit-random-secret>`                             |
| `JWT_EXPIRES_IN`                 | Bearer JWT lifetime in seconds (default: `604800` = 7 days)                                             | Yes (prod) | `604800`                                                        |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS` | Window of the attempt limits of `/auth/login` and `/auth/register` (default: `600`)                     | No         | `600`                                                           |
| `AUTH_RATE_LIMIT_IP_LIMIT`       | Attempts per client IP in one window (default: `30`)                                                    | No         | `30`                                                            |
| `AUTH_RATE_LIMIT_EMAIL_LIMIT`    | Attempts per email in one window (default: `10`)                                                        | No         | `10`                                                            |
| `TRUST_PROXY_HOPS`               | Reverse proxies in front of the API whose forwarded address Express trusts (default: `1`, as on Render) | No         | `1`                                                             |
| `ADMIN_EMAIL`                    | Email for the initial seeded `ADMIN` account (ADR-0006)                                                 | Yes (seed) | `admin@example.com`                                             |
| `ADMIN_USERNAME`                 | Public display username (`^[A-Za-z0-9_]{3,30}$`) for the initial `ADMIN` account                        | Yes (seed) | `hexablock_admin`                                               |
| `ADMIN_PASSWORD`                 | Password for the initial `ADMIN` account (12–128 characters, NFR-06b)                                   | Yes (seed) | `<generated-passphrase-12-to-128-chars>`                        |

## Documentation

| Document                                     | Holds                                                                                        |
| -------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [docs/requirements.md](docs/requirements.md) | Requirement catalog: constraints, functional and non-functional requirements with stable IDs |
| [docs/adr/](docs/adr/)                       | Architecture Decision Records                                                                |
| [docs/openapi.yaml](docs/openapi.yaml)       | The OpenAPI 3.1 API contract (base path `/api/v1`, validated in CI)                          |
| [docs/domain-model.md](docs/domain-model.md) | The domain model: aggregates, value objects, glossary, tables and queries                    |
| [docs/level-format.md](docs/level-format.md) | The level file format and the rules JSON Schema cannot check                                 |
| [docs/diagrams/](docs/diagrams/)             | Class, layers and entity-relationship diagrams, their sources and the UML rules              |
| [odd/](odd/)                                 | One document per substantial task: specs, verification and log                               |
| [AGENTS.md](AGENTS.md)                       | Rules every contributor and AI agent follows                                                 |
| [AI_USAGE.md](AI_USAGE.md)                   | Log of every significant use of AI, with the critical evaluation                             |

## Project structure

The layout of `src/` follows [ADR-0003](docs/adr/0003-clean-architecture-in-nestjs.md): modules first, then the four layers of [Architecture](#architecture) inside each module and in `shared/`. Every path below is checked by `node tool/check-readme.mjs`.

| Path                                       | Contains                                                                                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.ts`, `src/app.module.ts`         | The composition root: starts Nest and imports the module of each feature                                                                                |
| `src/shared/domain/`                       | Value objects shared by every module (`GameId`, `UserId`, `LevelId`, `Timestamp`), `VariantStatsConfig`, domain errors                                  |
| `src/shared/application/`                  | `IUseCase`, paging, shared ports and the aspects in `decorators/` (logging, resilience, authorization)                                                  |
| `src/shared/interface-adapters/`           | The health controller, the clock adapter, the logger adapter and HTTP helpers                                                                           |
| `src/shared/frameworks/`                   | Configuration, Prisma client and database probe, HTTP setup, the OpenAPI loader and `shared.module.ts`                                                  |
| `src/modules/accounts/`                    | Module `accounts`: `UserAccount` aggregate, register and sign-in use cases, `JwtAuthGuard`; the JWT and Argon2id adapters are in `frameworks/security/` |
| `src/modules/progress/`                    | Module `progress`: `PlayerProgress` aggregate, sync and read use cases, leaderboards, Prisma repository                                                 |
| `src/modules/levels/`                      | Module `levels`: `LevelDefinition` aggregate, validators per `gameId`, level use cases and repository                                                   |
| `src/modules/<module>/index.ts`            | The only door into a module: input ports, their types and guards (checked by `tool/check-architecture.mjs`)                                             |
| `prisma/`                                  | `schema.prisma`, the SQL migrations in `migrations/` and `seed.ts`                                                                                      |
| `levels/`                                  | The level files of the level-based variants, checked by `tool/check-levels.mjs`                                                                         |
| `test/unit/`, `test/e2e/`, `test/support/` | Unit tests, endpoint and contract tests, and the Testing APIs, fakes and Object Mothers                                                                 |
| `tool/`                                    | The quality gates run by the pre-push hook and the CI, and their tests in `tool/test/`                                                                  |
| `docs/`                                    | Requirements, ADRs, the OpenAPI contract, the level schema, the domain model and the diagrams                                                           |
| `odd/`                                     | One document per substantial task                                                                                                                       |
| `.github/`                                 | The CI workflow, including the gated production deploy                                                                                                  |

## Troubleshooting

Only problems the team met.

| Problem                                                                                     | Cause                                                                                                                                                                         | What to do                                                                                                                                                     |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `git push` fails in the `openapi` pre-push hook on Windows with `schema ... already exists` | Redocly reports the `level.schema.json` examples of `docs/openapi.yaml` twice on that platform, also on a clean `main`; the hook only runs when the push touches the contract | Check the contract with `npx redocly lint docs/openapi.yaml`; the CI validates it on Linux. Ask the team before skipping any hook, and never use `--no-verify` |
| The first request to the deployed API takes 30–50 seconds or times out                      | The Render free tier spins an idle service down ([ADR-0007](docs/adr/0007-deployment-provider.md)); the UptimeRobot monitor on `GET /health` reduces it                       | Retry once; give the client a timeout above one minute. A paused monitor brings the delay back                                                                 |
| The pre-push `class-model` check fails after you change a class in `src/`                   | The diagrams and `docs/diagrams/class-model.json` must describe the code                                                                                                      | Update the model, run `node tool/class-model/generate.mjs`, and check with `node tool/class-model/check-code.mjs`                                              |
| `node tool/check-readme.mjs` fails after you change a file the README quotes                | A code excerpt, a link or a cited path no longer matches the repository                                                                                                       | Update the excerpt or the path in the README; the message names the README line                                                                                |

## AI Usage Documentation

How the team uses AI tools, with the prompts, results, corrections and a critical evaluation: [AI_USAGE.md](AI_USAGE.md).

## Contributing

Conventional Commits, branch naming, quality gates and the pull request process: [CONTRIBUTING.md](CONTRIBUTING.md).

## Team

| Member         | GitHub                                      | Main areas                                                      |
| -------------- | ------------------------------------------- | --------------------------------------------------------------- |
| Eduard Velasco | [Eduardvs13](https://github.com/Eduardvs13) | Generic engine, Hexa Lines, client architecture                 |
| Valentina Maza | [valenmaza](https://github.com/valenmaza)   | User interface, Hexa Fit, Hexa Sort, level design               |
| Ali Dahouk     | [AS18DC](https://github.com/AS18DC)         | API: authentication, progress, leaderboards, levels, deployment |

The areas follow the current work plan and say who leads each part; every member can explain any part of the project.

## Credits

Third-party code and tools: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## License

[MIT](LICENSE) © 2026 Valentina Maza, Ali Dahouk, Eduard Velasco.
