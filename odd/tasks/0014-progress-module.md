# 0014 — `progress` module (P-1 generic stats, offline-first merge, advisory locking, AOP decorators, Prisma persistence)

- **Status:** In review — ready for PR on `feat/progress`
- **Owner:** Ali Dahouk
- **Branch / PR:** `feat/progress` (PR #38)
- **Requirements:** C-05, C-08, C-13, C-22, C-23, C-24, C-29, C-31, C-32, C-33, FR-12, FR-21, FR-25, NFR-01, NFR-02, NFR-03, NFR-06
- **ADRs:** 0002 (NestJS, PostgreSQL, Prisma), 0003 (Clean Architecture modules & layers, `index.ts` module boundary), 0004 (contract-first generic `gameId` model, server-only progress merge), 0008 (offline play, commutative/idempotent merge, 300 s clock-skew tolerance), 0009 (tactical DDD without strategic DDD: `PlayerProgress` aggregate root, one repository per aggregate, immutable value objects)

## Objective

Implement the complete `progress` module (`src/modules/progress/`) across all four Clean Architecture layers with `GET /api/v1/progress` and `PUT /api/v1/progress/sync`, the P-1 generic key-to-integer statistics domain model (`ResultStats`, `GameResult`, `LevelResult`, `ClockSkewTolerance`, `PlayerProgress`), PostgreSQL transaction-scoped advisory locking (`pg_advisory_xact_lock`), strict cross-module communication through `levels/index.ts` and `accounts/index.ts`, AOP use-case decoration (`decorateUseCase`), and unit + PGlite integration + HTTP e2e tests.

## Problem

With `levels` (`0012`) and `accounts` (`0013`) in `main`, signed-in players still need to retrieve their stored progress per variant (`GET /api/v1/progress`) and synchronize offline progress (`PUT /api/v1/progress/sync`) with server-side commutative, idempotent merging across both `ENDLESS` and `LEVELS` variants without variant-specific conditionals or race conditions on first-time syncs.

## Scope

- In scope:
  - `progress` layer 1 (`src/modules/progress/domain/`): `ResultStats`, `GameResult`, `LevelResult`, `ClockSkewTolerance`, `PlayerProgress` (`empty`, `fromSubmission` enforcing rules 1–5, strictly commutative and idempotent `mergeWith`, `bestResultFor`, `hasCompleted`, `completedLevelCount`, `isEmpty`, `restore`), and `LevelNotFoundError` (`LEVEL_NOT_FOUND`), with zero `gameId` conditionals.
  - `progress` layer 2 (`src/modules/progress/application/`): ports (`ProgressRepository`, `GameCatalog`, `LevelCatalog`) and use cases (`GetProgressUseCase`, `SyncProgressUseCase`, `toGameProgressOutput`) with zero framework or `gameId` dependencies.
  - `progress` layers 3 & 4 (`src/modules/progress/interface-adapters/`, `frameworks/`, `index.ts`): `LevelsGameCatalogAdapter`, `LevelsLevelCatalogAdapter` (consuming only `src/modules/levels/index.ts`), `ProgressPersistenceMapper`, `PrismaProgressRepository` (`pg_advisory_xact_lock(hashtext($1 || ':' || $2))` inside `$transaction`, upserting only new/changed `game_progress` or `level_progress` rows with `updated_at` from `Clock`), strict DTO/query parsers (`parseGetProgressQuery`, `parseSyncProgressRequest`), `ProgressController` guarded by `JwtAuthGuard` (`src/modules/accounts/index.ts`), `ProgressModule` wiring `decorateUseCase(...)` (`['PLAYER', 'ADMIN']` authorization, transient Prisma retry + error translation, logging), public barrel `src/modules/progress/index.ts`, and `AppModule` registration.
  - Unit tests (`test/unit/shared/value-objects.spec.ts` INT4 max bounds, `test/unit/progress/{progress-value-objects,player-progress,get-progress.use-case,sync-progress.use-case}.spec.ts`), Object Mother, fakes, Testing APIs (`test/support/progress/`), PGlite integration + HTTP e2e tests (`test/e2e/progress.e2e-spec.ts`), multi-connection PostgreSQL concurrency test (`test/e2e/progress-concurrency.e2e-spec.ts`), and CI `postgres:16-alpine` service (`.github/workflows/ci.yml`).
  - Contract and docs: `SubmittedStatsMap` (`maximum: 2147483647`) in `docs/openapi.yaml`, `LevelCatalog` note (`ListLevelsUseCase`) in `docs/domain-model.md` §4.1, `odd/tasks/0014-progress-module.md`, and `AI_USAGE.md`.
- Out of scope: `/leaderboards/*` endpoints (`feat/leaderboards`).

## Specs

- **S1** (C-22, C-32, C-33, FR-12, FR-21, `docs/domain-model.md` §2.3): `ResultStats`, `GameResult`, `LevelResult`, `ClockSkewTolerance` (300 s), and `PlayerProgress` live in `src/modules/progress/domain/` with zero framework/I/O imports and zero `gameId` conditionals. `PlayerProgress.fromSubmission` enforces submission rules 1–5 and rejects future timestamps > 300 s ahead of `Clock.now()`. `PlayerProgress.mergeWith` is strictly commutative and idempotent across `ENDLESS` and `LEVELS` (including informative `score` merge tie-breaking in `hexa-sort`).
- **S2** (C-05, C-08, C-22, ADR-0003, ADR-0008): `GetProgressUseCase` and `SyncProgressUseCase` implement `IUseCase<TInput, TOutput>` using only `ProgressRepository`, `GameCatalog`, `LevelCatalog`, and `Clock`. `SyncProgressUseCase` distinguishes `404 LEVEL_NOT_FOUND` (unknown level across all games) from `400 VALIDATION_ERROR` (level belonging to another game). Both use cases are wrapped with `decorateUseCase(...)` (`['PLAYER', 'ADMIN']`, retry on transient Prisma errors, safe logging).
- **S3** (ADR-0002, ADR-0003, ADR-0004, `docs/domain-model.md` §4.1–§4.2, `docs/openapi.yaml`): `LevelsGameCatalogAdapter` and `LevelsLevelCatalogAdapter` call only `levels/index.ts` use cases (zero cross-module table queries). `PrismaProgressRepository` executes `SELECT pg_advisory_xact_lock(hashtext($1 || ':' || $2))` inside `prisma.$transaction(...)` before loading, merging, and upserting `game_progress` or `level_progress` rows. `ProgressController` exposes `GET /api/v1/progress` (optional `?gameId=`, returning only variants with recorded progress or `[]`) and `PUT /api/v1/progress/sync` (`200 OK`, pull-only returning `stats: null`/`achievedAt: null` or `levels: []`), guarded by `JwtAuthGuard` from `accounts/index.ts`.
- **S4** (C-13, C-23, C-24): All unit, PGlite integration (including advisory lock verification), and HTTP e2e tests follow AAA and `should_<result>_when_<condition>`, achieve >= 90% line coverage in `domain/` and `application/`, and pass every mandatory repository quality gate.

## Allowed edit surfaces

- `src/shared/domain/variant-stats-config.ts`
- `src/modules/progress/**`
- `src/app.module.ts`
- `docs/openapi.yaml`, `docs/domain-model.md`
- `.github/workflows/ci.yml`
- `test/support/progress/**`
- `test/unit/shared/value-objects.spec.ts`
- `test/unit/progress/**`
- `test/e2e/progress.e2e-spec.ts`, `test/e2e/progress-concurrency.e2e-spec.ts`
- `odd/tasks/0014-progress-module.md`, `AI_USAGE.md`

## Tasks

- [x] **T1** (S1) Implement `src/modules/progress/domain/` (`errors.ts`, `ResultStats`, `GameResult`, `LevelResult`, `ClockSkewTolerance`, `PlayerProgress`, `index.ts`).
- [x] **T2** (S2) Implement `src/modules/progress/application/` ports (`GameCatalog`, `LevelCatalog`, `ProgressRepository`) and use cases (`GetProgressUseCase`, `SyncProgressUseCase`, `toGameProgressOutput`).
- [x] **T3** (S3) Implement `src/modules/progress/interface-adapters/` (tokens, `LevelsGameCatalogAdapter`, `LevelsLevelCatalogAdapter`, `ProgressPersistenceMapper`, `PrismaProgressRepository` with `pg_advisory_xact_lock`, strict DTO/query parsers, `ProgressController`), `frameworks/progress.module.ts`, `index.ts`, and `AppModule` registration.
- [x] **T4** (S4) Write Object Mother, in-memory fakes, Testing APIs, unit tests (`test/unit/progress/*.spec.ts`), and PGlite integration + HTTP e2e tests (`test/e2e/progress.e2e-spec.ts`).
- [x] **T5** (S4) Create `odd/tasks/0014-progress-module.md`, append to `AI_USAGE.md`, and run all 10 mandatory verification commands.
- [x] **T6** (S1, S3, S4 — PR #38 review) Enforce signed 32-bit integer upper bound (`2147483647`, NFR-06c) in `VariantStatsConfig.validateStats` and `docs/openapi.yaml` (`SubmittedStatsMap`, leaving aggregated `StatsMap` unbounded); add multi-connection PostgreSQL advisory-lock concurrency test (`test/e2e/progress-concurrency.e2e-spec.ts`) wired to a `postgres:16-alpine` service in `.github/workflows/ci.yml`; add missing e2e tests (`hexa-merge` same-player round-trip per C-24c, `GET /progress` 400 validation errors, `hexa-sort` INT4 overflow); document `ListLevelsUseCase` in `docs/domain-model.md` §4.1 and pass explicit `hasLevelsField` in `SyncProgressUseCase` / `PlayerProgress.fromSubmission`.

## Verification

Commands executed:

```bash
npm run lint -- --max-warnings=0
npm run format:check
npm run build
npm test -- --coverage
npm run test:e2e
npm run check:openapi
node tool/check-architecture.mjs
node tool/check-test-names.mjs
node tool/check-coverage.mjs
node tool/check-levels.mjs
```

| Spec | Evidence | Verdict |
|---|---|---|
| S1 | `test/unit/progress/progress-value-objects.spec.ts` (14 tests) and `test/unit/progress/player-progress.spec.ts` (16 tests) verify `ResultStats`, `GameResult`, `LevelResult`, `ClockSkewTolerance` (300 s boundary), submission rules 1–5, and commutative/idempotent `mergeWith` (including `hexa-sort` informative `score` merge tie-breaker); `progress/domain` line coverage **93.5%** (`src/modules/*/domain` **93.9%**); `node tool/check-architecture.mjs` passes **5/5** rules confirming zero `gameId` conditionals. | PASS |
| S2 | `test/unit/progress/get-progress.use-case.spec.ts` (7 tests) and `test/unit/progress/sync-progress.use-case.spec.ts` (12 tests) verify both use cases with hand-written fakes, `LEVEL_NOT_FOUND` vs wrong-game `VALIDATION_ERROR`, unauthorized rejection, and AOP authorization/retry/logging; `progress/application` line coverage **97.7%** (`src/modules/*/application` **98.5%**). | PASS |
| S3 | `test/e2e/progress.e2e-spec.ts` (22 PGlite + HTTP e2e tests) verifies `GET /api/v1/progress` (empty, mixed `ENDLESS` + `LEVELS`, `?gameId=` filter, `hexa-merge` same-player save-and-recover, multi-user isolation, `400 VALIDATION_ERROR` on unknown/repeated query params, `404 GAME_NOT_FOUND`, `401`), `PUT /api/v1/progress/sync` (pull-only without inserting rows, `hexa-lines`/`hexa-merge`/`hexa-fit`/`hexa-sort` merges, `401`, `404 GAME_NOT_FOUND`, `404 LEVEL_NOT_FOUND`, `400 VALIDATION_ERROR` for clock skew > 300 s, cross-game levelId, invalid `stats`, `hexa-sort` `score > 2147483647`, and extra fields), and `pg_advisory_xact_lock(hashtext(...))` execution inside PGlite `$transaction`; `test/e2e/progress-concurrency.e2e-spec.ts` (2 multi-connection PostgreSQL tests running 5 rounds of simultaneous first-sync races in `ENDLESS` and `LEVELS`) runs in CI against `postgres:16-alpine` via `CONCURRENCY_DATABASE_URL` and skips cleanly locally when unset. | PASS |
| S4 | All 10 mandatory quality gates pass cleanly (`lint --max-warnings=0`, `format:check`, `build`, `npm test -- --coverage` 26 suites / 258 tests, `npm run test:e2e` 5 passed + 1 skipped local concurrency suite / 73 passed + 2 skipped tests, `check:openapi` 0 errors / 0 warnings, `check-architecture.mjs` 5/5 OK, `check-test-names.mjs` 333 tests OK, `check-coverage.mjs` all 4 areas >= 90%, `check-levels.mjs` 27 valid / 10 rejected). | PASS |

## Open questions

- None. Resolved before coding: confirmed strict adherence to `docs/openapi.yaml` and ADR-0008 for both `PUT /api/v1/progress/sync` (`200 OK`, idempotent) and `GET /api/v1/progress` (optional `?gameId=` filter, returning only variants where the user has recorded progress or `[]`, while `PUT /api/v1/progress/sync` pull-only returns `stats: null`/`achievedAt: null` or `levels: []`).

## Next step

Commit changes on `feat/progress`, open PR #5 into `main`, and verify CI passes on GitHub Actions; follow up with `/leaderboards/*` in `feat/leaderboards`.

## Log

- 2026-12-06 — Ali Dahouk with Antigravity (Gemini 4 Neon): detected and resolved two prompt-vs-contract discrepancies before coding (confirmed `PUT /api/v1/progress/sync` and `GET /api/v1/progress` optional `?gameId=` returning only variants with recorded progress per `docs/openapi.yaml` and ADR-0008); implemented the full 4-layer `progress` module (`ResultStats`, `GameResult`, `LevelResult`, `ClockSkewTolerance`, `PlayerProgress`, `LevelNotFoundError`; `GameCatalog`, `LevelCatalog`, `ProgressRepository`, `GetProgressUseCase`, `SyncProgressUseCase`; `LevelsGameCatalogAdapter`, `LevelsLevelCatalogAdapter`, `ProgressPersistenceMapper`, `PrismaProgressRepository` with `pg_advisory_xact_lock`, strict DTO/query parsers, `ProgressController`, `ProgressModule` with `decorateUseCase`, `src/modules/progress/index.ts`, and `AppModule` wiring); added 49 unit tests and 18 PGlite integration + HTTP e2e tests; updated `AI_USAGE.md` and verified all 10 mandatory quality gates.
- 2026-12-08 — Ali Dahouk with Antigravity (Gemini 4 Neon): applied Eduard Velasco's PR #38 review changes — enforced signed 32-bit integer maximum (`2147483647`, NFR-06c) in `VariantStatsConfig.validateStats` and `docs/openapi.yaml` (`SubmittedStatsMap` for progress payloads while keeping aggregated `StatsMap` unbounded for leaderboards) with unit and e2e tests; added multi-connection PostgreSQL concurrency test (`test/e2e/progress-concurrency.e2e-spec.ts` + `ProgressConcurrencyTestApi`) and `postgres:16-alpine` service with `CONCURRENCY_DATABASE_URL` in `.github/workflows/ci.yml`; added missing e2e tests (`hexa-merge` same-player round-trip per C-24c, `GET /api/v1/progress` 400 validation errors, `hexa-sort` INT4 overflow); documented `ListLevelsUseCase` in `docs/domain-model.md` §4.1 and replaced the synthetic `levelSubmissions = []` with explicit `hasLevelsField`; re-verified all 10 mandatory quality gates.
