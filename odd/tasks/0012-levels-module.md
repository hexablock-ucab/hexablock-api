# 0012 — `levels` module (4-layer Clean Architecture, Strategy validators, AOP decorators, Prisma persistence)

- **Status:** In review — ready for PR on `feat/levels`
- **Owner:** Ali Dahouk
- **Branch / PR:** `feat/levels`
- **Requirements:** C-05, C-06, C-08, C-13, C-22, C-23, C-24, C-29, C-31, C-32, FR-14, FR-21, FR-22, FR-23, FR-25, FR-40, FR-43, FR-44, NFR-01, NFR-02, NFR-03, NFR-06
- **ADRs:** 0002 (NestJS, PostgreSQL, Prisma), 0003 (Clean Architecture modules & layers, public entry `index.ts`), 0004 (generic `gameId` model & version rule), 0006 (ADMIN-only level changes via authorization aspect), 0008 (incremental level sync `syncedAt` / `updatedAfter`), 0009 (tactical DDD without strategic DDD)

## Objective

Implement the complete `levels` business module (`src/modules/levels/`) and the shared domain value objects it depends on (`src/shared/domain/`), strictly obeying Clean Architecture, Strategy-based per-`gameId` level validation (`HexaFitLevelValidator`, `HexaSortLevelValidator`), AOP use-case decoration (`decorateUseCase`), Prisma persistence with atomic version guards and unique constraint mapping, and unit + PGlite integration + HTTP e2e tests.

## Problem

After establishing Prisma/PGlite persistence (`0010`) and pure TypeScript AOP decorators (`0011`), the API needs shared cross-module value objects (`GameId`, `LevelId`, `ProgressMode`, `Timestamp`, `VariantStatsConfig`) and the `levels` module to serve `GET /api/v1/levels` (public download and incremental sync via `syncedAt`/`updatedAfter`), `POST /api/v1/levels` and `PUT /api/v1/levels/:levelId` (ADMIN-only creation and versioned updates with geometric/schema validation and per-game seed uniqueness), plus the cross-module catalog queries (`FindGameUseCase`, `FindLevelIdsOfGameUseCase`) required by `progress`.

## Scope

- In scope:
  - Shared domain VOs (`src/shared/domain/`): `ValidationError`, `GameId`, `LevelId`, `ProgressMode`, `Timestamp`, `VariantStatsConfig`, and barrel `index.ts`.
  - `levels` layer 1 (`src/modules/levels/domain/`): `GameName`, `LevelNumber`, `LevelVersion`, `LevelDocument`, read-only catalog entity `Game`, aggregate root `LevelDefinition`, domain errors (`GameNotFoundError`, `GameHasNoLevelsError`, `LevelNotFoundError`, `LevelAlreadyExistsError`, `LevelVersionNotGreaterError`, `LevelValidationError`), and Strategy validators (`GridTopology`, `LevelSchemaValidator`, `HexaFitLevelValidator`, `HexaSortLevelValidator`, `LevelValidatorRegistry`).
  - `levels` layer 2 (`src/modules/levels/application/`): ports (`GameCatalogReader`, `LevelRepository`), and use cases (`ListLevelsUseCase`, `CreateLevelUseCase`, `UpdateLevelUseCase`, `FindGameUseCase`, `FindLevelIdsOfGameUseCase`) with zero `gameId` conditionals.
  - `levels` layers 3 & 4 (`src/modules/levels/interface-adapters/`, `frameworks/`, `index.ts`): `LevelPersistenceMapper`, `PrismaGameCatalogReader`, `PrismaLevelRepository`, `LevelsController`, `LevelsModule` wiring `decorateUseCase(...)`, public barrel `src/modules/levels/index.ts`, and `AppModule` registration.
  - Unit tests (`test/unit/shared/value-objects.spec.ts`, `test/unit/levels/*.spec.ts`), Object Mother, in-memory fakes, Testing APIs (`test/support/`), and PGlite integration + HTTP e2e suite (`test/e2e/levels.e2e-spec.ts`).
  - Documentation updates: `README.md` (Strategy pattern entry), `odd/tasks/0012-levels-module.md`, and `AI_USAGE.md`.
- Out of scope: JWT authentication guard and `/auth/*` endpoints (`feat/accounts`), progress sync and leaderboards (`feat/progress`), and changing the `GET /levels` OpenAPI contract (confirmed: `docs/openapi.yaml` has no pagination parameters or `meta.pagination` on `GET /levels`).

## Specs

- **S1** (C-32, `docs/domain-model.md` §2.1): `GameId`, `LevelId`, `ProgressMode`, `Timestamp`, and `VariantStatsConfig` live in `src/shared/domain/` as self-validating immutable value objects with no setters; `VariantStatsConfig` validates generic key-value `stats` and compares results deterministically with optional `mergeTieBreakers`.
- **S2** (C-05, C-06, C-22, ADR-0004, ADR-0009, `docs/level-format.md`): `LevelDefinition` protects identity consistency (`levelId`, `gameId`, `number`) and strictly increasing `version` (`LEVEL_VERSION_NOT_GREATER`); `HexaFitLevelValidator` enforces L1, L2, F1–F5, and the PR #24 non-symmetric solved-orientation rule (FIT-2); `HexaSortLevelValidator` enforces L1, L2, S1–S2, and exposes `uniquePayloadKey(document)` (`seed:<payload.tray.seed>`). All 27 bundled level/example files pass and all valid-JSON invalid fixtures in `tool/fixtures/invalid-levels/` are rejected.
- **S3** (C-05, C-08, C-22, ADR-0006, ADR-0008): `ListLevelsUseCase`, `CreateLevelUseCase`, `UpdateLevelUseCase`, `FindGameUseCase`, and `FindLevelIdsOfGameUseCase` implement `IUseCase<TInput, TOutput>` with zero `gameId` conditionals in `application/`. `CreateLevelUseCase` and `UpdateLevelUseCase` enforce per-game `uniquePayloadKey` uniqueness via `LevelRepository` (excluding self on `PUT`) and are wrapped by `decorateUseCase(...)` with `AuthorizingUseCaseDecorator` (`ADMIN`), `ResilientUseCaseDecorator`, and `LoggingUseCaseDecorator`.
- **S4** (C-05, ADR-0002, ADR-0003, FR-23, FR-25): `PrismaLevelRepository` maps Postgres/Prisma unique violations (`P2002` / `23505`) to `LevelAlreadyExistsError` and executes atomic `UPDATE "levels" ... WHERE "level_id" = $1 AND "version" < $2` mapping zero affected rows to `LevelVersionNotGreaterError` or `LevelNotFoundError`. `LevelsController` aligns 100% with `docs/openapi.yaml` (`GET /levels` with `gameId`/`updatedAfter` returning `syncedAt` + `levels` in `ResponseMeta`, `POST /levels`, `PUT /levels/:levelId`), passing `actor: request.user ?? null`. Only the public API is exported via `src/modules/levels/index.ts`.
- **S5** (C-13, C-23, C-24): All unit, PGlite integration, and HTTP e2e tests follow AAA and `should_<result>_when_<condition>`, achieve >= 90% line coverage across `src/shared/domain`, `src/shared/application`, `src/modules/*/domain`, and `src/modules/*/application`, and pass all repository quality gates.

## Allowed edit surfaces

- `src/shared/domain/**`
- `src/modules/levels/**`
- `src/app.module.ts`
- `test/support/**`
- `test/unit/shared/value-objects.spec.ts`
- `test/unit/levels/**`
- `test/e2e/levels.e2e-spec.ts`
- `README.md`, `odd/tasks/0012-levels-module.md`, `AI_USAGE.md`

## Tasks

- [x] **T1** (S1) Implement shared domain VOs (`ValidationError`, `GameId`, `LevelId`, `ProgressMode`, `Timestamp`, `VariantStatsConfig`) in `src/shared/domain/`.
- [x] **T2** (S2) Implement `levels` domain VOs, `Game`, `LevelDefinition`, errors, topologies, `HexaFitLevelValidator`, `HexaSortLevelValidator`, and `LevelValidatorRegistry`.
- [x] **T3** (S3) Implement `GameCatalogReader`, `LevelRepository`, and all 5 use cases (`ListLevelsUseCase`, `CreateLevelUseCase`, `UpdateLevelUseCase`, `FindGameUseCase`, `FindLevelIdsOfGameUseCase`).
- [x] **T4** (S4) Implement `LevelPersistenceMapper`, `PrismaGameCatalogReader`, `PrismaLevelRepository`, `LevelsController`, `LevelsModule` (with `decorateUseCase`), `src/modules/levels/index.ts`, and `AppModule` registration.
- [x] **T5** (S5) Write Object Mother, in-memory fakes, Testing APIs, unit tests, and PGlite integration + HTTP e2e tests (`test/e2e/levels.e2e-spec.ts`).
- [x] **T6** Update `README.md`, `odd/tasks/0012-levels-module.md`, and `AI_USAGE.md`, and run every mandatory verification gate.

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
| S1 | `test/unit/shared/value-objects.spec.ts` (37 tests) verifies `GameId`, `LevelId`, `ProgressMode`, `Timestamp`, and `VariantStatsConfig` (`validateStats`, `compare` with/without `mergeTieBreakers`, bounds, immutability); `node tool/check-coverage.mjs` reports `src/shared/domain` **93.8%** (min 90%). | PASS |
| S2 | `test/unit/levels/level-definition.spec.ts` (19 tests) and `test/unit/levels/level-validators.spec.ts` (28 tests) verify `LevelDefinition.create/revise`, `LevelValidatorRegistry`, `HexaFitLevelValidator` (L1, L2, F1–F5, FIT-2 PR #24), `HexaSortLevelValidator` (L1, L2, S1–S2, `uniquePayloadKey`), acceptance of all 27 bundled/example level files, and rejection of all 9 valid-JSON invalid fixtures; `src/modules/*/domain` line coverage **93.1%**. | PASS |
| S3 | `test/unit/levels/{list-levels,create-level,update-level,catalog-queries}.use-case.spec.ts` (25 tests) verify all 5 use cases with hand-written fakes; `src/modules/*/application` line coverage **100.0%**; `node tool/check-architecture.mjs` passes **5 of 5 rules applied** (confirming zero `gameId` conditionals in `application/` and module-boundary compliance). | PASS |
| S4 | `test/e2e/levels.e2e-spec.ts` (24 integration + HTTP e2e tests on real PGlite) verifies `GET /api/v1/levels` (variant filter, ordering, `updatedAfter >=`, `400 GAME_HAS_NO_LEVELS`, `404 GAME_NOT_FOUND`, `400 VALIDATION_ERROR`), `POST`/`PUT` (`401` unauthenticated, `403` `PLAYER`, `201`/`200` `ADMIN`, `409 LEVEL_ALREADY_EXISTS`, `409 LEVEL_VERSION_NOT_GREATER`, `404 LEVEL_NOT_FOUND`, `400` path/body mismatch and `hexa-sort` seed uniqueness), atomic repository version guard, `levels_game_id_number_key` mapping, and public `FindGameUseCase`/`FindLevelIdsOfGameUseCase` queries. | PASS |
| S5 | `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run build`, `npm test -- --coverage` (16 suites, 155 unit tests), `npm run test:e2e` (3 suites, 35 e2e/integration tests), `npm run check:openapi` (valid, 0 errors, 0 warnings), `node tool/check-architecture.mjs` (5/5 OK), `node tool/check-test-names.mjs` (190 tests OK), `node tool/check-coverage.mjs` (all 4 areas >= 90%), and `node tool/check-levels.mjs` (27 valid, 10 invalid rejected) all pass. | PASS |

## Open questions

- None. Resolved before coding: confirmed `GET /api/v1/levels` follows `docs/openapi.yaml` and ADR-0008 strictly (`gameId` + `updatedAfter` only, returning `{ syncedAt, levels }` with `ResponseMeta` and no pagination parameters) so the contract with `hexablock-app` remains unbroken.

## Next step

Commit changes on `feat/levels`, open the pull request into `main`, and verify CI passes on GitHub Actions.

## Log

- 2026-12-03 — Ali Dahouk with Antigravity (Gemini 4 Neon): detected and resolved the `GET /levels` pagination vs `docs/openapi.yaml` contract discrepancy before coding (confirmed strict OpenAPI/ADR-0008 compliance); implemented shared domain value objects (`ValidationError`, `GameId`, `LevelId`, `ProgressMode`, `Timestamp`, `VariantStatsConfig`), the complete 4-layer `levels` module (`Game`, `LevelDefinition`, VOs, `HexaFitLevelValidator`/`HexaSortLevelValidator` Strategy + `LevelValidatorRegistry`, 5 use cases with `decorateUseCase(...)`, Prisma repositories with atomic version update and unique constraint mapping, `LevelsController`, `LevelsModule`, `src/modules/levels/index.ts`), 115 new unit tests + 24 new PGlite integration/HTTP e2e tests, updated `README.md` and `AI_USAGE.md`, and verified all 10 mandatory quality gates.
