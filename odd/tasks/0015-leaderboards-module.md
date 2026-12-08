# 0015 — Leaderboards endpoints and queries in `progress` (`PageRequest`, `Rank`, `LeaderboardQuery`, `UsernameDirectory`, AOP decorators)

- **Status:** In review — ready for PR on `feat/leaderboards`
- **Owner:** Ali Dahouk
- **Branch / PR:** `feat/leaderboards` (PR #6)
- **Requirements:** C-05, C-08, C-13, C-22, C-23, C-24, C-29, C-31, C-32, C-33, FR-13, FR-22, FR-25, NFR-01, NFR-02, NFR-03
- **ADRs:** 0002 (NestJS, PostgreSQL, Prisma), 0003 (Clean Architecture modules & layers, `index.ts` module boundary), 0004 (contract-first generic `gameId` model), 0008 (offline play, leaderboard consistency with merged progress), 0009 (tactical DDD without strategic DDD: read-only leaderboard queries returning application read models)

## Objective

Implement the public global and per-level leaderboard endpoints and queries inside `src/modules/progress/` (`GET /api/v1/leaderboards/{gameId}` and `GET /api/v1/leaderboards/{gameId}/levels/{levelId}`), adding `PageRequest` in `src/shared/application/`, `PaginatedResponse` metadata support in `ResponseEnvelopeInterceptor`, application-layer read models (`Rank`, `EndlessLeaderboardEntry`, `LevelLeaderboardEntry`, `LevelBasedLeaderboardEntry`), `LeaderboardQuery` and `UsernameDirectory` ports, safe dynamic SQL parameterized by `VariantStatsConfig` (`RANK-1`, `RANK-2`, `RANK-3`), `AccountsUsernameDirectoryAdapter` via `accounts/index.ts`, AOP-decorated use cases, and unit + PGlite integration + HTTP e2e tests.

## Problem

With `levels` (`0012`), `accounts` (`0013`), and authenticated progress sync (`0014`) in `main`, clients still need public, deterministic, paginated global and per-level leaderboards (`FR-22`) computed directly from `game_progress` and `level_progress` according to each variant's `VariantStatsConfig` without duplicating logic per `gameId` or performing cross-module SQL joins.

## Scope

- In scope:
  - Shared pagination (`src/shared/application/page-request.ts`, `src/shared/interface-adapters/http/response-envelope.interceptor.ts`): `PageRequest` (`limit` 1–100 default 50, `offset` ≥ 0 default 0) and `PaginatedResponse<T>` assembling `meta: { timestamp, pagination: { limit, offset, total } }` while leaving non-paginated envelopes unchanged.
  - `progress` layer 1 (`src/modules/progress/domain/errors.ts`, `index.ts`): `GameHasNoLevelsError` (`GAME_HAS_NO_LEVELS`, 400) for level-leaderboard requests on `ENDLESS` variants.
  - `progress` layer 2 (`src/modules/progress/application/`): `Rank` (`Rank.at(page, index)`), immutable read models (`EndlessLeaderboardEntry`, `LevelLeaderboardEntry`, `LevelBasedLeaderboardEntry`), ports (`LeaderboardQuery`, `UsernameDirectory`), output mappers (`leaderboard-output.ts`), and use cases (`GetGlobalLeaderboardUseCase`, `GetLevelLeaderboardUseCase`) with zero `gameId` conditionals.
  - `progress` layers 3 & 4 (`src/modules/progress/interface-adapters/`, `frameworks/progress.module.ts`, `index.ts`): `AccountsUsernameDirectoryAdapter` (calling only `FindUsernamesUseCase` from `src/modules/accounts/index.ts`), `PrismaLeaderboardQuery` (safe dynamic SQL generated solely from validated `VariantStatsConfig` keys for `RANK-1`, `RANK-2`, and `RANK-3`, safe `bigint` → `number` conversion accepting aggregated sums > `2147483647`, omitting `NULL` optional stat sums such as absent `score` in `hexa-sort`, and accurate `total` count even when `offset >= total`), strict query parser (`parseLeaderboardQuery`), public `LeaderboardsController`, and `ProgressModule` AOP wiring (`ResilientUseCaseDecorator` + `LoggingUseCaseDecorator`, without role authorization).
  - Unit tests (`test/unit/shared/page-request.spec.ts`, `test/unit/progress/{leaderboard-models,get-global-leaderboard.use-case,get-level-leaderboard.use-case}.spec.ts`), hand-written fakes and Testing APIs (`test/support/`), PGlite integration + HTTP e2e tests (`test/e2e/leaderboards.e2e-spec.ts`), `odd/tasks/0015-leaderboards-module.md`, and `AI_USAGE.md`.
- Out of scope: client Pact contract tests (follow-up once `hexablock-app` publishes pacts).

## Specs

- **S1** (C-32, FR-22, FR-25, `docs/domain-model.md` §2.1, `docs/openapi.yaml`): `PageRequest` validates `limit` (integer 1–100, default 50) and `offset` (integer ≥ 0, default 0) in `src/shared/application/page-request.ts`; `ResponseEnvelopeInterceptor` wraps `PaginatedResponse<T>` into `{ success: true, data, meta: { timestamp, pagination: { limit, offset, total } } }` without altering non-paginated responses.
- **S2** (C-05, C-08, C-22, C-32, FR-22, `docs/domain-model.md` §2.3 & §4.1): `Rank`, `EndlessLeaderboardEntry`, `LevelLeaderboardEntry`, `LevelBasedLeaderboardEntry`, `LeaderboardQuery`, `UsernameDirectory`, `GetGlobalLeaderboardUseCase`, and `GetLevelLeaderboardUseCase` live in `src/modules/progress/application/` with zero framework imports and zero `gameId` conditionals. `GetLevelLeaderboardUseCase` throws `GAME_HAS_NO_LEVELS` (400) for `ENDLESS` variants, `LEVEL_NOT_FOUND` (404) for unknown levels, and `VALIDATION_ERROR` (400) for levels belonging to another variant. Both use cases are decorated with `decorateUseCase(...)` (resilience + logging, public access).
- **S3** (ADR-0002, ADR-0003, ADR-0004, `docs/domain-model.md` §4.1 & §4.3, `docs/openapi.yaml`): `AccountsUsernameDirectoryAdapter` consumes only `src/modules/accounts/index.ts`; `PrismaLeaderboardQuery` queries only `game_progress` and `level_progress` with parameterized SQL driven by `VariantStatsConfig`, preserves `RANK-1`/`RANK-2`/`RANK-3` equivalence with domain `isBetterThan` + `userId ASC`, handles `bigint` sums > `2147483647`, and omits `NULL` optional stat sums. `LeaderboardsController` exposes public `GET /api/v1/leaderboards/:gameId` and `GET /api/v1/leaderboards/:gameId/levels/:levelId` with strict query validation.
- **S4** (C-13, C-23, C-24): All unit, PGlite integration, and HTTP e2e tests follow AAA and `should_<result>_when_<condition>`, achieve >= 90% line coverage across `shared/domain`, `shared/application`, `modules/*/domain`, and `modules/*/application`, and pass all 10 mandatory repository quality gates.

## Allowed edit surfaces

- `src/shared/application/page-request.ts`
- `src/shared/interface-adapters/http/response-envelope.interceptor.ts`
- `src/modules/progress/**`
- `test/support/page-request.test-api.ts`
- `test/support/progress/**`
- `test/unit/shared/page-request.spec.ts`
- `test/unit/progress/**`
- `test/e2e/leaderboards.e2e-spec.ts`
- `odd/tasks/0015-leaderboards-module.md`, `AI_USAGE.md`

## Tasks

- [x] **T1** (S1) Implement `PageRequest` in `src/shared/application/page-request.ts` and `PaginatedResponse` handling in `ResponseEnvelopeInterceptor`.
- [x] **T2** (S2) Add `GameHasNoLevelsError` to `progress/domain` and implement `Rank`, leaderboard read models, `LeaderboardQuery`, `UsernameDirectory`, `GetGlobalLeaderboardUseCase`, and `GetLevelLeaderboardUseCase` in `progress/application`.
- [x] **T3** (S3) Implement `AccountsUsernameDirectoryAdapter`, `PrismaLeaderboardQuery` (`RANK-1`, `RANK-2`, `RANK-3`), `parseLeaderboardQuery`, `LeaderboardsController`, tokens, `ProgressModule` AOP wiring, and public barrel exports.
- [x] **T4** (S4) Write unit tests (`page-request.spec.ts`, `leaderboard-models.spec.ts`, `get-global-leaderboard.use-case.spec.ts`, `get-level-leaderboard.use-case.spec.ts`), hand-written fakes, Testing APIs, and PGlite + HTTP e2e tests (`test/e2e/leaderboards.e2e-spec.ts`).
- [x] **T5** (S4) Create `odd/tasks/0015-leaderboards-module.md`, append to `AI_USAGE.md`, and run all 10 mandatory verification commands.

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
| S1 | `test/unit/shared/page-request.spec.ts` (7 tests) achieves **100.0%** line coverage on `src/shared/application/page-request.ts` (`src/shared/application` **100.0%**); `test/e2e/leaderboards.e2e-spec.ts` and existing e2e suites confirm `meta.pagination` on leaderboard responses and unchanged `meta: { timestamp }` on non-paginated endpoints. | PASS |
| S2 | `test/unit/progress/leaderboard-models.spec.ts` (8 tests), `get-global-leaderboard.use-case.spec.ts` (9 tests), and `get-level-leaderboard.use-case.spec.ts` (10 tests) verify `Rank.at`, read models (including aggregated stats > `2147483647`), `GAME_HAS_NO_LEVELS`, `GAME_NOT_FOUND`, `LEVEL_NOT_FOUND`, cross-game `VALIDATION_ERROR`, and AOP resilience/logging; `src/modules/*/application` line coverage **99.0%**; `check-architecture.mjs` passes **5/5** rules confirming zero `gameId` conditionals and strict `index.ts` module boundaries. | PASS |
| S3 | `test/e2e/leaderboards.e2e-spec.ts` (11 PGlite + HTTP e2e tests) verifies public access without JWT, `hexa-lines` and `hexa-merge` `RANK-1` ordering matching `GameResult.isBetterThan` + `userId ASC`, non-overlapping pagination and accurate `total` past end of list, `hexa-fit` and `hexa-sort` `RANK-3` ordering (including omitted `NULL` `score`, SCORE-1 rank independence, and `bigint` summed `score = 3500000000` > `2147483647`), per-level `RANK-1` / `RANK-2` matching `LevelResult.isBetterThan` + `userId ASC`, and `400 GAME_HAS_NO_LEVELS` / `404 GAME_NOT_FOUND` / `404 LEVEL_NOT_FOUND` / `400 VALIDATION_ERROR` contracts. | PASS |
| S4 | All 10 mandatory quality gates pass cleanly (`lint --max-warnings=0`, `format:check`, `build`, `npm test -- --coverage` 30 suites / 292 tests, `npm run test:e2e` 6 passed + 1 skipped local concurrency suite / 84 passed + 2 skipped tests, `check:openapi` 0 errors / 0 warnings, `check-architecture.mjs` 5/5 OK, `check-test-names.mjs` 378 tests OK, `check-coverage.mjs` all 4 areas >= 90%, `check-levels.mjs` 27 valid / 10 rejected). | PASS |

## Open questions

- None.

## Next step

Commit changes on `feat/leaderboards`, open PR #6 into `main`, and verify CI passes on GitHub Actions.

## Log

- 2026-12-08 — Ali Dahouk with Antigravity (Gemini 4 Neon): implemented `PageRequest` (`src/shared/application/page-request.ts`) and `PaginatedResponse` envelope handling in `ResponseEnvelopeInterceptor`; added `GameHasNoLevelsError` (`progress/domain`), `Rank`, `EndlessLeaderboardEntry`, `LevelLeaderboardEntry`, `LevelBasedLeaderboardEntry`, `LeaderboardQuery`, `UsernameDirectory`, `GetGlobalLeaderboardUseCase`, and `GetLevelLeaderboardUseCase` (`progress/application`) with zero `gameId` conditionals; implemented `AccountsUsernameDirectoryAdapter` (via `accounts/index.ts`), `PrismaLeaderboardQuery` (`RANK-1`, `RANK-2`, `RANK-3` parameterized SQL with `bigint` sum support and `NULL` optional stat omission), `parseLeaderboardQuery`, public `LeaderboardsController`, and `ProgressModule` AOP wiring; added 34 unit tests and 11 PGlite + HTTP e2e tests; created `odd/tasks/0015-leaderboards-module.md`, appended to `AI_USAGE.md`, and verified all 10 mandatory quality gates.
