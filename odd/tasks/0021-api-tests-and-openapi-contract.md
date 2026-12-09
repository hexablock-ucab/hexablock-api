# 0021 — Harden API test suite and OpenAPI contract (C-23, C-24, C-26)

- **Status:** Verifying
- **Owner:** Eduard Velasco
- **Branch / PR:** `test/openapi-contract` · paired with `hexablock-app` `test/openapi-contract`
- **Requirements:** C-13, C-22, C-23, C-24, C-26, FR-21, FR-22, FR-25, NFR-01, NFR-02
- **ADRs:** ADR-0002, ADR-0004, ADR-0009

## Objective

Make the API integration suite run cleanly on Windows, prove fifth-variant genericity via data only, align unit and e2e tests with `AGENTS.md` §5, and formalize the shared OpenAPI 3.1 contract (`ErrorDetail.field` indexed paths and C-26 decision P-3).

## Problem

1. On Windows with Node 22+, `test/support/pglite-database.ts` spawned `prisma.cmd` via `execFile` without a shell, causing 80 of 86 e2e tests to fail with `spawn EINVAL` (CVE-2024-27980).
2. No integration test demonstrated that adding a fifth variant (`test-variant`) in the `games` table works through progress sync and leaderboards without editing `src/`.
3. Several unit test files tested trivial constructors, guards, controllers, or logger wrappers that `AGENTS.md` §5 explicitly reserves for endpoint tests or excludes.
4. Multiple tests in `test/e2e/progress.e2e-spec.ts` called `whenPutProgressSync` during Arrange instead of keeping a single `when` act.
5. `docs/openapi.yaml` did not specify the indexed JSON path format of `ErrorDetail.field` (`levels[1].stats.stars`, `levels[0].levelId`, `levels[0].achievedAt`) that the client relies on to isolate rejected levels, and `AGENTS.md` §5 / `README.md` still referenced an unadopted Pact workflow instead of the shared OpenAPI schema contract (decision P-3).

## Scope

- In scope: `test/**`, `docs/openapi.yaml`, `AGENTS.md`, `README.md`, `odd/tasks/0021-api-tests-and-openapi-contract.md`, `AI_USAGE.md`.
- Out of scope: any production source file under `src/`.

## Specs

- **S1** (C-24a): Given Windows with Node >= 18.20.2 / 22+, when `npm run test:e2e` runs, then `PGliteTestDatabase.applyMigrations` launches `require.resolve('prisma/build/index.js')` via `process.execPath` without `shell: true` and all PGlite e2e suites pass.
- **S2** (NFR-01, FR-21, FR-22, C-24b): Given a fifth `ENDLESS` variant `test-variant` inserted into `games` with its own `VariantStatsConfig` (`score` DESC) and no edits in `src/`, when two players sync scores via `PUT /api/v1/progress/sync` and `GET /api/v1/leaderboards/test-variant` is queried, then players are returned in descending score order and isolated from other variants.
- **S3** (C-23, `AGENTS.md` §5): Given the testing policy in `AGENTS.md` §5, when redundant unit specs for trivial errors, `HealthController`, `NestUseCaseLogger`, and `JwtAuthGuard` (already covered for 401 missing, malformed, and expired tokens in `accounts.e2e-spec.ts`) are removed and `global-exception.filter.spec.ts` keeps only the unhandled-500 fallback test, then all remaining unit tests and the 90% coverage gate pass.
- **S4** (`AGENTS.md` §5): Given `test/e2e/progress.e2e-spec.ts`, when setup syncs use `ProgressEndpointTestApi.givenSyncedProgress(...)`, then every test has a single `when` act.
- **S5** (FR-25, C-26, ADR-0004): Given `docs/openapi.yaml` describing `ErrorDetail.field` as `"JSON path of the rejected field; elements of levels carry their index, e.g. levels[1].stats.stars"`, when level sync requests fail on `levels[1].stats.stars`, `levels[0].levelId`, or `levels[0].achievedAt`, then `progress.e2e-spec.ts` verifies each exact indexed field path in the `400 VALIDATION_ERROR` response.
- **S6** (C-26, decision P-3): Given `AGENTS.md` §5 and `README.md`, when contract testing is documented, then the unadopted Pact wording is replaced with the shared `docs/openapi.yaml` schema-based contract verified by both repositories.

## Allowed edit surfaces

- `test/**`
- `docs/openapi.yaml`
- `AGENTS.md`
- `README.md`
- `odd/tasks/0021-api-tests-and-openapi-contract.md`
- `AI_USAGE.md`

## Tasks

- [x] **T1** (S1) Fix `test/support/pglite-database.ts` to execute Prisma CLI via `process.execPath` and verify `npm run test:e2e` on Windows.
- [x] **T2** (S2) Add `test/support/progress/test-variant.mother.ts`, `test/support/progress/test-variant-genericity.test-api.ts`, and `test/e2e/test-variant-genericity.e2e-spec.ts`.
- [x] **T3** (S3) Remove disallowed unit specs (and unused support test APIs) and trim `test/unit/shared/global-exception.filter.spec.ts` to the unhandled-500 test.
- [x] **T4** (S4) Add `givenSyncedProgress(...)` to `ProgressEndpointTestApi` and update `test/e2e/progress.e2e-spec.ts` to one `when` per test.
- [x] **T5** (S5) Update `ErrorDetail.field` in `docs/openapi.yaml` and add indexed-path e2e assertions in `test/e2e/progress.e2e-spec.ts` (PR #41 is not yet in `main`).
- [x] **T6** (S6) Update `AGENTS.md` §5 and `README.md` contract test documentation and add ODD task 0021 + `AI_USAGE.md` entry.

## Verification

Commands, run exactly as written:

```bash
npm run check:openapi
npm run lint -- --max-warnings=0
npm run format:check
npm run build
npm test -- --coverage
npm run test:e2e
node tool/check-architecture.mjs
node tool/check-test-names.mjs
node tool/check-coverage.mjs
```

| Spec | Evidence | Verdict |
|---|---|---|
| S1 | Baseline on Windows: 80 failed, 4 passed, 2 skipped (86 total, `spawn EINVAL`). After fix: 84 passed, 0 failed, 2 skipped (86 total). | Pass |
| S2 | `test/e2e/test-variant-genericity.e2e-spec.ts` passes (2/2 tests) with `git diff origin/main -- src/` empty. | Pass |
| S3 | Unit tests reduced cleanly from 30 suites (292 tests) to 25 suites (267 tests); `node tool/check-coverage.mjs` passes (`src/shared/domain` 94.8%, `src/shared/application` 99.3%, `src/modules/*/domain` 93.9%, `src/modules/*/application` 99.0%). | Pass |
| S4 | All setup sync calls in `test/e2e/progress.e2e-spec.ts` use `givenSyncedProgress(...)`; every test executes a single `when` act. | Pass |
| S5 | `docs/openapi.yaml` passes `npm run check:openapi`; `test/e2e/progress.e2e-spec.ts` passes (89 passed + 2 skipped = 91 total e2e tests across 8 suites). | Pass |
| S6 | `AGENTS.md` §5 and `README.md` updated to the shared OpenAPI 3.1 contract; zero remaining references to Pact. | Pass |

## Open questions

None.

## Next step

Review and merge paired draft PRs on `test/openapi-contract` in `hexablock-api` and `hexablock-app` (once `hexablock-api` PR merges to `main`, refresh `packages/hexablock_adapters/test/contract/openapi.yaml` in `hexablock-app` if `docs/openapi.yaml` changed).

## Log

- 2026-12-09 09:45 — Eduard Velasco (prompt): Harden API test suite on `test/openapi-contract` (PGlite Windows fix, fifth test-variant genericity e2e test, remove disallowed unit specs per `AGENTS.md` §5, single-act progress e2e refactor, `ErrorDetail.field` indexed path contract + e2e tests, replace Pact wording in `AGENTS.md` §5 / `README.md`) and pair with `hexablock-app` shared OpenAPI schema contract PR.
- 2026-12-09 09:53 — Commit `2219020`: fixed PGlite Windows `spawn EINVAL` (80 failed -> 84 passed, 2 skipped).
- 2026-12-09 10:02 — Commit `888941c`: added `test-variant` genericity e2e suite (2 tests, zero `src/` changes).
- 2026-12-09 10:05 — Commit `911467d`: removed redundant unit specs and unused test APIs; kept unhandled-500 test in `global-exception.filter.spec.ts` (292 -> 267 unit tests, coverage >= 93.9%).
- 2026-12-09 10:08 — Commit `d7ad982`: refactored `progress.e2e-spec.ts` to single-act via `givenSyncedProgress(...)`.
- 2026-12-09 10:21 — Commit `57141d8`: documented indexed `ErrorDetail.field` in `docs/openapi.yaml`, verified all 3 indexed paths in `progress.e2e-spec.ts` (89 passed, 2 skipped e2e tests), and added OpenAPI 3.1 sibling descriptions on level requestBody refs so Redocly CLI validates examples on Windows without colliding on `level.schema.json`'s `$id`.
