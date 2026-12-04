# 0010 — Prisma PostgreSQL schema, SQL migration, idempotent seed, `/health/ready`, and PGlite test harness

- **Status:** Implemented — ready for PR review
- **Owner:** Ali Dahouk
- **Branch / PR:** `feat/database-prisma`
- **Requirements:** C-05, C-22, C-23, C-24, C-24a, C-24b, C-31, FR-23, FR-25, NFR-01, NFR-02, NFR-03, NFR-06a, NFR-06b, NFR-06e
- **ADRs:** 0002 (PostgreSQL, Prisma, Argon2id, migrations-only integration schema), 0003 (Clean Architecture by module and layer), 0004 (generic `gameId` model and version-guarded level seed), 0006 (ADMIN credentials from env vars), 0007 (`/health/ready`, `DATABASE_URL` / `DIRECT_URL`, idempotent seed)

## Objective

Establish the PostgreSQL persistence infrastructure for `hexablock-api` with Prisma 6, the five-table relational schema and initial SQL migration (`docs/domain-model.md` §4), an idempotent seed script (games catalog with P-1 `stats_config`, level files, and Argon2id `ADMIN` account), a real database-backed `GET /api/v1/health/ready` readiness probe respecting Clean Architecture, and a reusable in-memory PGlite integration test harness.

## Problem

After bootstrapping NestJS (task 0001), the API has no database schema, no Prisma client, no seeded game catalog or levels, no real database readiness check for `GET /api/v1/health/ready`, and no in-memory PostgreSQL test harness to run repository and migration tests in CI without Docker.

## Scope

- In scope: `prisma/schema.prisma`, `prisma/migrations/20261203000000_init/migration.sql`, `prisma/migrations/migration_lock.toml`, `prisma/seed.ts`; `ServiceUnavailableError` (`src/shared/domain/`), `DatabaseHealthCheck` port (`src/shared/application/ports/`), `HealthController` `/health/ready` (`src/shared/interface-adapters/`), `PrismaService` and `PrismaDatabaseHealthCheck` (`src/shared/frameworks/database/`), `SharedModule` wiring; reusable `PGliteTestDatabase` harness (`test/support/pglite-database.ts`); unit, e2e, and PGlite integration tests; `.env.example`, `package.json` scripts, `README.md`, `AI_USAGE.md`.
- Out of scope: business modules (`accounts`, `progress`, `levels`) and their repositories/endpoints.

## Specs

- **S1** (ADR-0002, `docs/domain-model.md` §4): `prisma/schema.prisma` and `prisma/migrations/20261203000000_init/migration.sql` define `games`, `users`, `levels`, `game_progress`, and `level_progress` with all `CHECK` constraints, `ON DELETE RESTRICT ON UPDATE RESTRICT` foreign keys, `users_username_lower_key` unique expression index, and JSONB ranking expression indexes (`game_progress_ranking_idx`, `level_progress_ranking_idx`).
- **S2** (C-05, ADR-0003, ADR-0007, FR-25): `PrismaService` (`OnModuleInit`/`OnModuleDestroy`) and `PrismaDatabaseHealthCheck` live in `src/shared/frameworks/database/`, implementing `DatabaseHealthCheck` from `src/shared/application/ports/`. `GET /api/v1/health/ready` returns `200` `{ success: true, data: { status: "ready", database: "up" }, meta: { timestamp } }` when `SELECT 1` succeeds and `503 SERVICE_UNAVAILABLE` when the database is unreachable. `node tool/check-architecture.mjs` passes.
- **S3** (ADR-0004, ADR-0006, ADR-0007, NFR-06): `prisma/seed.ts` idempotently upserts the 4 variants (`hexa-lines`, `hexa-merge`, `hexa-fit`, `hexa-sort`) with their P-1 `stats_config`, inserts/updates all 25 level JSON files from `levels/` only when the file `version` is strictly greater than the stored `version`, and creates the `ADMIN` account from `ADMIN_EMAIL`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD` hashed with Argon2id, failing clearly if required env vars are missing (zero hardcoded secrets).
- **S4** (C-23, C-24a, C-24b): `PGliteTestDatabase` starts in-memory PGlite over `PGLiteSocketServer` and deploys the real SQL migration via `prisma migrate deploy`. Integration tests verify tables, indexes, `CHECK` constraints, `lower(username)` uniqueness, `ON DELETE RESTRICT`, double-run seed idempotency with Argon2id verification, higher-version level preservation, and missing-env rejection; unit and e2e tests cover `/api/v1/health/ready` (`200` and `503`).
- **S5** (C-13, NFR-06e): `.env.example`, `package.json`, `README.md`, and `AI_USAGE.md` are updated with zero secrets committed, and all repository quality gates pass.

## Allowed edit surfaces

- `prisma/**`
- `src/shared/**`
- `test/**`
- `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.build.json`, `lefthook.yml`, `.env.example`
- `README.md`, `AI_USAGE.md`, `odd/tasks/0010-database-prisma.md`

## Tasks

- [x] **T1** (S1) Install Prisma 6, `argon2`, `tsx`, `@electric-sql/pglite`, and `@electric-sql/pglite-socket`; author `prisma/schema.prisma` and initial SQL migration with `CHECK` constraints and expression indexes.
- [x] **T2** (S2) Implement `ServiceUnavailableError`, `DatabaseHealthCheck` port, `PrismaService`, `PrismaDatabaseHealthCheck`, `HealthController` `/health/ready`, and `SharedModule` wiring.
- [x] **T3** (S3) Implement idempotent `prisma/seed.ts` (`games` P-1 `stats_config`, version-guarded `levels/`, env-driven Argon2id `ADMIN` user) and npm scripts (`db:generate`, `db:migrate`, `db:migrate:deploy`, `db:seed`, `seed`).
- [x] **T4** (S4) Implement reusable `PGliteTestDatabase` harness in `test/support/pglite-database.ts` plus unit, e2e, and PGlite integration tests following AAA and `should_<result>_when_<condition>`.
- [x] **T5** (S5) Update `.env.example`, `README.md`, `odd/tasks/0010-database-prisma.md`, and `AI_USAGE.md`.
- [x] **T6** Run every mandatory verification command and record actual evidence.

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
| S1 | `prisma/schema.prisma` verified with `prisma generate` and `prisma migrate diff`; `prisma/migrations/20261203000000_init/migration.sql` deployed cleanly via `prisma migrate deploy` onto in-memory PGlite; integration tests confirm all 5 tables, all 12 indexes (including `users_username_lower_key`, `game_progress_ranking_idx`, `level_progress_ranking_idx`), all `CHECK` constraints, and `ON DELETE RESTRICT`. | PASS |
| S2 | `GET /api/v1/health/ready` tested in unit (`test/unit/shared/health.controller.spec.ts`, 3 tests) and e2e (`test/e2e/health.e2e-spec.ts`, 6 tests including real PGlite `200` ready and unreachable DB `503 SERVICE_UNAVAILABLE`); `node tool/check-architecture.mjs` passes with 0 violations. | PASS |
| S3 | `prisma/seed.ts` verified on PGlite across two consecutive runs (`4` games with P-1 `stats_config`, `25` levels with `0` rewritten on second run, `1` `ADMIN` account with verified `$argon2id$` hash), higher-version level preservation (`version: 99` untouched), and explicit error when `ADMIN_*` env vars are missing. | PASS |
| S4 | `npm test -- --coverage` (4 suites, 11 tests; `src/shared/domain` 100.0% line coverage), `npm run test:e2e` (2 suites, 11 tests on PGlite), `node tool/check-test-names.mjs` (22 tests checked), `node tool/check-coverage.mjs` (`src/shared/domain` 100.0%). | PASS |
| S5 | `.env.example` contains only local placeholders with blank `ADMIN_PASSWORD`; `lint --max-warnings=0`, `format:check`, `build`, `check:openapi`, `check-levels.mjs`, and `AI_USAGE.md` all clean. | PASS |

## Open questions

- None.

## Next step

Commit changes on `feat/database-prisma`, open the pull request into `main`, and verify CI passes on GitHub Actions.

## Log

- 2026-12-03 — Ali Dahouk with Antigravity (Gemini 4 Neon): implemented Prisma 6 schema and PostgreSQL SQL migration (`games`, `users`, `levels`, `game_progress`, `level_progress`, `CHECK` constraints, `ON DELETE/UPDATE RESTRICT`, `lower(username)` unique index, JSONB ranking expression indexes), `PrismaService` + `DatabaseHealthCheck` port + `GET /api/v1/health/ready` (`200` ready / `503 SERVICE_UNAVAILABLE`), idempotent `prisma/seed.ts` (4 games with P-1 `stats_config`, 25 version-guarded levels, env-driven Argon2id `ADMIN`), reusable `PGliteTestDatabase` harness (`@electric-sql/pglite` + `@electric-sql/pglite-socket` + `prisma migrate deploy`), unit/e2e/integration tests, docs, and verified all quality gates.
