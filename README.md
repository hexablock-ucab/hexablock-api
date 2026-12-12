# HexaBlock API — one backend for every variant

[![CI](https://github.com/hexablock-ucab/hexablock-api/actions/workflows/ci.yml/badge.svg)](https://github.com/hexablock-ucab/hexablock-api/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/tests-unit%20%7C%20integration%20%7C%20contract-blue)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

> Semester project — _Desarrollo de Software_, Universidad Católica Andrés Bello (UCAB), 2026-2.
> Team: Valentina Maza · Ali Dahouk · Eduard Velasco — see [Team](#team).

> **Project status:** Deployed at https://hexablock-api-200z.onrender.com/api/v1. Architecture documentation and diagrams are in progress.
> **Project status:** design and contract baseline stage. Requirements, OpenAPI 3.1 contract, domain/data model (`docs/domain-model.md` and `docs/diagrams/er-diagram.png`), core ADRs (`Accepted`: ADR-0001 to ADR-0006, ADR-0009, ADR-0010; `Proposed`: ADR-0007, ADR-0008), and CI quality gates are in place; backend implementation starts with the NestJS scaffold (task 0001). Sections marked _TODO_ are filled as the implementation lands.

## Description

REST API of [HexaBlock Suite](https://github.com/hexablock-ucab/hexablock-app): user accounts with JWT, progress sync, global leaderboards and level definitions for the four game variants. `gameId` is a dimension of one generic model, so a new variant needs configuration, not new endpoints or tables.

Stack: NestJS, TypeScript, PostgreSQL with Prisma, and Argon2id for passwords ([ADR-0002](docs/adr/0002-nestjs-and-postgresql.md)). The contract is the OpenAPI 3.1 document [docs/openapi.yaml](docs/openapi.yaml), written first and served as Swagger UI at `/api/docs` ([ADR-0004](docs/adr/0004-contract-first-generic-gameid-model.md)).

## Documentation

| Document                                     | Holds                                                                                        |
| -------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [docs/requirements.md](docs/requirements.md) | Requirement catalog: constraints, functional and non-functional requirements with stable IDs |
| [docs/adr/](docs/adr/)                       | Architecture Decision Records                                                                |
| [docs/openapi.yaml](docs/openapi.yaml)       | The OpenAPI 3.1 API contract (base path `/api/v1`, validated in CI)                          |
| [docs/diagrams/](docs/diagrams/)             | ER diagram ([er-diagram.png](docs/diagrams/er-diagram.png), [er-diagram.puml](docs/diagrams/er-diagram.puml)) and UML rules; class and Clean layers diagrams under construction |
| [odd/](odd/)                                 | One document per substantial task: specs, verification and log                               |
| [AGENTS.md](AGENTS.md)                       | Rules every contributor and AI agent follows                                                 |

## Architecture

### Class diagram

Every class, interface and port of `src/` in one UML 2.5 diagram: one band per Clean Architecture layer (domain at the top, so every line between bands points up), one container per module, the design patterns as notes and the instantiation of each generic as `«bind»`. Generated from [`docs/diagrams/class-model.json`](docs/diagrams/class-model.json), which a CI check compares with the code in both directions.

[![Class diagram](docs/diagrams/class-diagram.png)](docs/diagrams/class-diagram.png)

Open the [SVG](docs/diagrams/class-diagram.svg) to zoom, the [interactive explorer](docs/diagrams/class-explorer.html) (download and open it offline) to filter by module, layer or pattern, or the editable [draw.io source](docs/diagrams/class-diagram.drawio).

### Clean Architecture layers

The four concentric layers with the real classes of each module in its sector, the ports on the border between the use cases and the adapters, the adapters that realize them, the aspects and the tests as the outer ring. Every dependency points to the center.

[![Clean Architecture layers](docs/diagrams/clean-architecture.png)](docs/diagrams/clean-architecture.png)

[SVG](docs/diagrams/clean-architecture.svg) · [draw.io source](docs/diagrams/clean-architecture.drawio) · supporting: the PostgreSQL [entity-relationship diagram](docs/diagrams/er-diagram.png). How the diagrams are generated and the notation: [docs/diagrams/README.md](docs/diagrams/README.md).

Clean Architecture (Martin, 2017) inside NestJS, organized by module first and by layer inside each module ([ADR-0003](docs/adr/0003-clean-architecture-in-nestjs.md)). The framework, the database and HTTP stay in the two outer layers. One deployable service with three business modules (C-29):

| Module   | Folder                 | Owns                                                                                                          |
| -------- | ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| Accounts | `src/modules/accounts` | Users, registration, sign-in and roles (`users`)                                                              |
| Progress | `src/modules/progress` | Progress sync and the leaderboards (`game_progress`, `level_progress`)                                        |
| Levels   | `src/modules/levels`   | Level definitions and the level-schema validator per `gameId` (`levels`, `games`)                             |
| Shared   | `src/shared`           | The generic use-case interface, the aspects, common value objects, the error filter, Prisma and configuration |

Each module and `src/shared` have the same four layers:

| Layer                | Folder in each module | Contents | Must not depend on                                                                      |
| -------------------- | --------------------- | -------- | --------------------------------------------------------------------------------------- |
| Entities             | `domain/`             | TODO     | Any other layer; NestJS, Prisma, Express, JWT or hashing libraries                      |
| Use cases            | `application/`        | TODO     | `interface-adapters/`, `frameworks/`; NestJS, Prisma, Express, JWT or hashing libraries |
| Interface adapters   | `interface-adapters/` | TODO     | `frameworks/`                                                                           |
| Frameworks & drivers | `frameworks/`         | TODO     | — (outermost layer)                                                                     |

`tool/check-architecture.mjs` checks, in the `pre-push` hook and in CI, the Dependency Rule in every module, that a module uses another one only through its `index.ts`, and the `gameId` rule.

Placements that are not obvious:

- **Composition root:** `src/main.ts` and `src/app.module.ts`; each module's `frameworks/` folder wires its plain use-case classes with factory providers (ADR-0003).
- **Module boundary:** another module uses `src/modules/<module>/index.ts`, which exports the input ports, their types and the guards. The Nest module and its tokens leave through `src/modules/<module>/frameworks/index.ts`, which only `app.module.ts` and the `*.module.ts` files import ([ADR-0003](docs/adr/0003-clean-architecture-in-nestjs.md), amended by [ADR-0010](docs/adr/0010-two-entries-per-module.md)).
- **Domain errors to HTTP:** one exception filter in `src/shared/interface-adapters` maps domain errors to status codes; the domain knows nothing about HTTP (ADR-0004).
- **Repository implementations and the ORM client:** the Prisma schema and client live in `src/shared/frameworks`; each module's repositories, in its `interface-adapters/`, convert Prisma models to domain objects and back (ADR-0002).
- **Who changes levels:** only a user with the ADMIN role, checked by the authorization aspect ([ADR-0006](docs/adr/0006-admin-only-level-changes.md)).
- **Domain model:** tactical DDD without strategic DDD ([ADR-0009](docs/adr/0009-tactical-ddd-in-the-api-domain.md)). Three aggregates (`UserAccount`, `PlayerProgress`, `LevelDefinition`), each changed only through its root and stored by its own repository; value objects where a concept has a rule of its own. The leaderboards are queries over the stored progress, not aggregates.

## API Overview

> Base path: `/api/v1`. Full schemas, ranking rules (`RANK-1`–`RANK-3`), response envelopes (`FR-25`) and examples live in [docs/openapi.yaml](docs/openapi.yaml) (served as Swagger UI at `/api/docs`, `FR-24`). Contract-first rules: [ADR-0004](docs/adr/0004-contract-first-generic-gameid-model.md).

| Method | Path                                      | Auth                        | Success                             | Errors                                   | Requirement     |
| ------ | ----------------------------------------- | --------------------------- | ----------------------------------- | ---------------------------------------- | --------------- |
| `POST` | `/auth/register`                          | Public                      | `201` (`user` + JWT)                | `400`, `409`, `500`                      | FR-20, NFR-06   |
| `POST` | `/auth/login`                             | Public                      | `200` (`user` + JWT)                | `400`, `401`, `500`                      | FR-20, NFR-06   |
| `GET`  | `/progress`                               | Bearer (`PLAYER` / `ADMIN`) | `200` (`progress[]`)                | `400`, `401`, `404`, `500`               | FR-21           |
| `PUT`  | `/progress/sync`                          | Bearer (`PLAYER` / `ADMIN`) | `200` (merged `GameProgress`)       | `400`, `401`, `404`, `500`               | FR-12, FR-21    |
| `GET`  | `/leaderboards/{gameId}`                  | Public                      | `200` (paginated `RANK-1`/`RANK-3`) | `400`, `404`, `500`                      | FR-13, FR-22    |
| `GET`  | `/leaderboards/{gameId}/levels/{levelId}` | Public                      | `200` (paginated `RANK-1`)          | `400`, `404`, `500`                      | FR-13, FR-22    |
| `GET`  | `/levels`                                 | Public                      | `200` (`syncedAt` + `levels[]`)     | `400`, `404`, `500`                      | FR-14, FR-23    |
| `POST` | `/levels`                                 | Bearer (`ADMIN`)            | `201` (`LevelDefinition`)           | `400`, `401`, `403`, `409`, `500`        | FR-23, ADR-0006 |
| `PUT`  | `/levels/{levelId}`                       | Bearer (`ADMIN`)            | `200` (`LevelDefinition`)           | `400`, `401`, `403`, `404`, `409`, `500` | FR-23, ADR-0006 |

## Design Patterns

> TODO: one row per implemented pattern, with the justification and a code excerpt.

| Pattern   | Category   | Where                                                                                                                               | Why here                                                                                                                                     |
| --------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Decorator | Structural | `src/shared/application/decorators/` (`AuthorizingUseCaseDecorator`, `ResilientUseCaseDecorator`, `LoggingUseCaseDecorator`)        | Implements cross-cutting aspects over `IUseCase<TInput, TOutput>` without coupling layer 2 to NestJS or external AOP libraries (C-08, C-05). |
| Strategy  | Behavioral | `src/modules/levels/domain/validators/` (`LevelSchemaValidator`, `HexaFitLevelValidator`, `HexaSortLevelValidator`, `LevelValidatorRegistry`) | Encapsulates per-`gameId` geometric and payload validation rules (`F1`–`F5`, `FIT-2`, `S1`–`S2`) plus cross-level uniqueness keys (`uniquePayloadKey`), keeping `levels/application` generic over `gameId` (C-06, C-22, ADR-0004). |

## SOLID Principles

> TODO: one concrete example per principle, with the class, the justification and an excerpt.

## AOP

Cross-cutting concerns are implemented in pure TypeScript as three GoF Decorators over the generic `IUseCase<TInput, TOutput>` interface in `src/shared/application/decorators/`, with zero external AOP libraries and zero `@nestjs/*` imports in layer 2 (C-05, C-08, NFR-03):

1. **`AuthorizingUseCaseDecorator`** — extracts the authenticated actor (from `AuthenticatedInput` or a custom extractor) and enforces allowed roles (`PLAYER`, `ADMIN`), throwing `UnauthorizedError` (`UNAUTHORIZED`) or `ForbiddenError` (`FORBIDDEN`) before invoking the inner use case (ADR-0006).
2. **`ResilientUseCaseDecorator`** — retries transient failures up to `maxAttempts` when `isRetryable(error)` matches, rethrows `DomainError` unaltered without retrying, and translates non-domain failures through an injected translator or a safe generic `UnexpectedError` (`INTERNAL_ERROR`) that never leaks internal details.
3. **`LoggingUseCaseDecorator`** — measures execution duration through the `Clock` port, logs use-case name, duration in milliseconds, and outcome/error code through the `UseCaseLogger` port (implemented by `NestUseCaseLogger` in `src/shared/interface-adapters/logging/`), and recursively redacts sensitive keys (`password`, `passwordHash`, `token`, `accessToken`, `refreshToken`, `authorization`, `secret`, `cookie`) and `Bearer` values (NFR-06).

`decorateUseCase(...)` stacks them in a consistent outer-to-inner order: **`Logging → Resilience → Authorization → UseCase`** (omitting authorization on public use cases).

**Why Decorator:** each aspect implements the same generic use-case interface it wraps, so one aspect class serves every use case and every `gameId`, and aspects can be stacked in the composition root. NestJS interceptors and guards are framework features, not the SOLID-based strategy the assignment asks for, so they are not the AOP mechanism here ([ADR-0002](docs/adr/0002-nestjs-and-postgresql.md), [ADR-0003](docs/adr/0003-clean-architecture-in-nestjs.md)).

## Getting Started

### Prerequisites

- **Node.js:** `>=22` (verified on `v22.23.2`)
- **npm:** `10.x` (verified on `10.9.8`)

### Setup and run

```bash
cp .env.example .env       # configure PORT, DATABASE_URL, DIRECT_URL and ADMIN_* locally
npm ci                     # installs dependencies, generates Prisma client and sets up git hooks
npm run db:migrate:deploy  # applies SQL migrations to PostgreSQL
npm run db:seed            # seeds the 4 game variants, 25 levels and initial ADMIN account
npm run start:dev          # starts the API in watch mode at http://localhost:3000/api/v1
```

Once running:

- Liveness endpoint (no DB query): `GET http://localhost:3000/api/v1/health`
- Readiness endpoint (`SELECT 1` probe): `GET http://localhost:3000/api/v1/health/ready`
- Interactive OpenAPI documentation (Swagger UI): `http://localhost:3000/api/docs`
- Export validated OpenAPI spec to `dist/openapi.yaml`: `npm run openapi:export`

## Running Tests

```bash
npm test -- --coverage               # unit tests with coverage report (coverage/lcov.info)
npm run test:e2e                     # HTTP endpoint tests with supertest
npm run lint -- --max-warnings=0     # ESLint (zero warnings allowed)
npm run format:check                 # Prettier formatting check
npm run build                        # TypeScript / NestJS production build
npm run check:openapi                # Redocly OpenAPI 3.1 contract validation
node tool/check-architecture.mjs     # Clean Architecture import & gameId rules
node tool/check-test-names.mjs       # should_<result>_when_<condition> naming gate
node tool/check-coverage.mjs         # 90% minimum line coverage in domain and application
node tool/check-levels.mjs           # level JSON Schema and geometric checks
node --test "tool/test/*.test.mjs"   # quality-gate tool tests
```

The backend is test-driven. Every test is named `should_<expected_result>_when_<condition>` and has Arrange – Act – Assert blocks. Each test reads as a story through a Testing API, and Object Mothers build the domain objects:

- **Unit:** aggregates through their roots, and use cases with every port replaced by an in-memory fake. Tests check the saved state, not the calls.
- **Integration:** use cases with the real repositories on PostgreSQL in memory (PGlite), created by the production migrations.
- **Endpoints:** `supertest` against the running API, including the `gameId` filter, validation errors and authorization.
- *Contract:* `test/e2e/openapi-contract.e2e-spec.ts` validates every request, every response and every example against `docs/openapi.yaml`.

The full rules are in [AGENTS.md §5](AGENTS.md#5-tests).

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

| Secret                   | Used by step                          | Purpose                                                               |
| ------------------------ | ------------------------------------- | --------------------------------------------------------------------- |
| `DATABASE_URL`           | `prisma migrate deploy`, `db:seed`    | Pooled Neon PostgreSQL TLS URL                                        |
| `DIRECT_URL`             | `prisma migrate deploy`               | Direct (non-pooled) Neon PostgreSQL TLS URL for migration locks       |
| `ADMIN_EMAIL`            | `npm run db:seed`                     | Email for the initial seeded `ADMIN` account (ADR-0006)               |
| `ADMIN_USERNAME`         | `npm run db:seed`                     | Public username for the initial seeded `ADMIN` account                |
| `ADMIN_PASSWORD`         | `npm run db:seed`                     | Password for the initial seeded `ADMIN` account (12–128 chars)        |
| `RENDER_DEPLOY_HOOK_URL` | Trigger Render deploy                 | Private Render deploy hook URL invoked after migrations and seed pass |

### Verified Render configuration

| Setting               | Value                                    | Notes                                                                                                       |
| --------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Runtime               | Node.js `>=22`                           | Native Node runtime (supports `argon2` native bindings)                                                     |
| Branch                | `main`                                   | Matches the protected release branch                                                                        |
| **Auto-Deploy**       | `Off`                                    | Deploys are triggered exclusively by the CI `deploy` job via `RENDER_DEPLOY_HOOK_URL`                       |
| **Build Command**     | `npm ci --include=dev && npm run build`  | Installs dev dependencies for `nest build` and runs `postinstall` (`prisma generate`)                       |
| **Start Command**     | `npm run start:prod`                     | Starts only `node dist/main` (migrations and seeding run earlier in CI so cold starts stay lean)            |
| **Health Check Path** | `/api/v1/health`                         | Lightweight liveness probe with no SQL query (post-deploy DB readiness is verified in CI via `/health/ready`) |

- **Idempotent deploys:** `npx prisma migrate deploy` applies only pending SQL migrations without schema drift, and `npm run db:seed` upserts the 4 game variants, updates bundled levels only when a file carries a strictly greater `version` (never overwriting higher-version `ADMIN` updates), and creates the initial `ADMIN` account only if absent.
- **Keep-alive monitor (ADR-0007):** **UptimeRobot** pings `GET https://hexablock-api-200z.onrender.com/api/v1/health` every **5 minutes** (no SQL query) to prevent Render free-tier spin-down without waking Neon or consuming Neon compute hours.

### Environment variables

Configure the runtime variables below in Render's **Environment** dashboard (never commit real secrets to Git, NFR-06e). `ADMIN_*` are consumed by `npm run db:seed` in the GitHub Actions `production` environment (and locally). For local development, copy `.env.example` to `.env` and fill in local values.

| Variable         | Purpose                                                                              | Required      | Example / format (no real secrets)                                         |
| ---------------- | ------------------------------------------------------------------------------------ | ------------- | -------------------------------------------------------------------------- |
| `NODE_ENV`       | Runtime environment (`development`, `production`, `test`)                            | Yes (prod)    | `production`                                                               |
| `PORT`           | HTTP port the server listens on (injected automatically by Render; local default 3000) | Yes (prod)  | `10000` (local default: `3000`)                                            |
| `DATABASE_URL`   | Pooled PostgreSQL TLS connection string for Prisma runtime queries                   | Yes           | `postgresql://<user>:<pass>@<pooler-host>/<db>?sslmode=require`            |
| `DIRECT_URL`     | Direct (non-pooled) PostgreSQL TLS connection string for `prisma migrate deploy`     | Yes           | `postgresql://<user>:<pass>@<direct-host>/<db>?sslmode=require`            |
| `JWT_SECRET`     | High-entropy HMAC secret signing Bearer JWTs (min. 32 bytes; the API refuses to start without it) | Yes | `<generated-256-bit-random-secret>`                                        |
| `JWT_EXPIRES_IN` | Bearer JWT lifetime in seconds (default: `604800` = 7 days)                          | Yes (prod)    | `604800`                                                                   |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS` | Window of the attempt limits of `/auth/login` and `/auth/register` (default: `600`) | No | `600` |
| `AUTH_RATE_LIMIT_IP_LIMIT` | Attempts per client IP in one window (default: `30`) | No | `30` |
| `AUTH_RATE_LIMIT_EMAIL_LIMIT` | Attempts per email in one window (default: `10`) | No | `10` |
| `TRUST_PROXY_HOPS` | Reverse proxies in front of the API whose forwarded address Express trusts (default: `1`, as on Render) | No | `1` |
| `ADMIN_EMAIL`    | Email for the initial seeded `ADMIN` account (ADR-0006)                              | Yes (seed)    | `admin@example.com`                                                        |
| `ADMIN_USERNAME` | Public display username (`^[A-Za-z0-9_]{3,30}$`) for the initial `ADMIN` account     | Yes (seed)    | `hexablock_admin`                                                          |
| `ADMIN_PASSWORD` | Password for the initial `ADMIN` account (12–128 characters, NFR-06b)                | Yes (seed)    | `<generated-passphrase-12-to-128-chars>`                                   |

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
