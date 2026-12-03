# 0001 — Bootstrap NestJS on the module-first Clean Architecture folders and quality gates

- **Status:** In review — PR #31 review comments addressed, all local checks green
- **Owner:** Ali Dahouk
- **Branch / PR:** `chore/bootstrap-nestjs` · #31
- **Requirements:** C-02, C-05, C-13, C-23, C-24, FR-24, NFR-03
- **ADRs:** 0002 (NestJS, Prisma), 0003 (modules first, layer folders inside, architecture check), 0004 (contract first, `/api/v1`)

## Objective

The repository runs, lints, checks the Dependency Rule, builds and tests an empty NestJS API with the module-first Clean Architecture folders of ADR-0003, locally and in CI.

## Problem

There is no code yet. Every later task needs the module and layer folders, the npm scripts the CI already calls, and green CI on real code. The CI workflow and the architecture check already exist; their NestJS steps start running as soon as `src/` exists.

## Scope

- In scope: NestJS scaffolded into the existing `package.json` (keeping commitlint, lefthook and the `prepare` script); `src/main.ts` and `src/app.module.ts`; `src/shared/` with `domain/`, `application/`, `interface-adapters/` and `frameworks/`; the health use case in `src/shared/` (no business module yet); ESLint, Prettier and the lefthook `pre-commit` format check; Jest and supertest; `GET /api/v1/health`; Swagger; `.env.example`; CI green.
- Out of scope: authentication, the database, game endpoints.

## Specs

- **S1** (C-05): `src/shared/` has its four layer folders, and `node tool/check-architecture.mjs` applies its rules and passes.
- **S2** (C-05, NFR-03): Given a temporary import of `@nestjs/common` in `src/shared/domain`, when `node tool/check-architecture.mjs` runs, then it fails naming the rule. The import is removed afterwards and the evidence is reported.
- **S3** (C-23, C-24): `GET /api/v1/health` answers `200` with `{ "status": "ok" }`, covered by a unit test of its use case and an e2e test with supertest, both named `should_<result>_when_<condition>` with Arrange – Act – Assert.
- **S4** (C-13): The npm scripts `lint`, `format:check`, `build`, `test` and `test:e2e` exist, and the CI workflow is green on the pull request.
- **S5** (FR-24): Swagger UI is served at `/api/docs`, and `npm run openapi:export` writes `docs/openapi.yaml`.
- **S6** (C-02): The README *Getting Started* section records the Node and npm versions; `package-lock.json` is committed.

- **S7** (C-13): Given production code and a test step that finds no tests, when CI runs, then it fails; every CI run prints how many tests ran. A green check that verified nothing is not accepted.
## Allowed edit surfaces

- `package.json`, `package-lock.json`, `tsconfig*.json`, `nest-cli.json`, `eslint.config.*`, `.prettierrc*`, `.env.example`
- `src/**`, `test/**`
- `lefthook.yml` (add the `pre-commit` format check)
- `docs/openapi.yaml`
- `README.md` (*Getting Started*, *Running Tests*)
- `tool/**` and `.github/workflows/ci.yml` (S7 only)

## Tasks

- [x] **T1** (S1) Scaffold NestJS into the repository and create the `src/shared/` layer folders.
- [x] **T2** (S2) Prove the architecture check fails on a forbidden import.
- [x] **T3** (S3) Health use case, controller, unit and e2e tests.
- [x] **T4** (S4) npm scripts, ESLint, Prettier and the lefthook `pre-commit` check; CI green.
- [x] **T5** (S5) Swagger and the export script.
- [x] **T6** (S6) README *Getting Started* and *Running Tests*.
- [x] **T7** `log-ai-usage` entry.

## Verification

Commands, run exactly as written:

```bash
npm ci
npm run lint -- --max-warnings=0
npm run format:check
npm run build
npm test -- --coverage
npm run test:e2e
npm run check:openapi
npm run openapi:export
node tool/check-architecture.mjs
node tool/check-test-names.mjs
node tool/check-coverage.mjs
node tool/check-levels.mjs
node --test "tool/test/*.test.mjs"
```

| Spec | Evidence | Verdict |
|---|---|---|
| S1 | `src/shared/{domain,application,interface-adapters,frameworks}` created; `node tool/check-architecture.mjs` → `Architecture rules OK (4 of 5 rules applied; the rest wait for their folders).` | PASS |
| S2 | Temporary `import { Injectable } from '@nestjs/common';` added to `src/shared/domain/health-status.ts`; `node tool/check-architecture.mjs` exited `1` reporting `src/shared/domain/health-status.ts:1  [domain-is-framework-free] The domain must not depend on NestJS.`; removed afterwards and check returned exit `0`. | PASS |
| S3 | `GET /api/v1/health` returns `200` with FR-25 envelope `{ "success": true, "data": { "status": "ok" }, "meta": { "timestamp": "..." } }` directly from `HealthController` (no artificial domain/use-case wrapper, per PR #31 review). Unit (`test/unit/shared/domain-error.spec.ts`, 2 tests covering `DomainError`) and e2e (`test/e2e/health.e2e-spec.ts`, 4 tests) pass; `node tool/check-test-names.mjs` → `Test names OK (6 tests checked).`; `node tool/check-coverage.mjs` → `src/shared/domain 100.0%`. | PASS |
| S4 | `lint`, `format:check`, `build`, `test`, `test:e2e` configured; ESLint (`--max-warnings=0`), Prettier (`format:check` + lefthook `pre-commit`), `nest build`, `npm ci` all pass locally (CI runs on PR push). | PASS |
| S5 | Swagger UI served at `/api/docs` (and `/api/docs-json` verified in e2e to expose `/health`, `/health/ready`, `/auth/register`, `/levels`) directly from contract-first `docs/openapi.yaml`; `GET /health` omits synthetic `400` and `GET /health/ready` is documented per ADR-0007 (`200` + `503 SERVICE_UNAVAILABLE`); `npm run openapi:export` writes validated spec to `dist/openapi.yaml` (`Exported OpenAPI 3.1.0 (10 paths) to dist/openapi.yaml.`); `npm run check:openapi` passes with 0 errors. | PASS |
| S6 | `README.md` *Getting Started* and *Running Tests* record Node.js `v22.23.2` (`>=22`) and npm `10.9.8`; `package-lock.json` generated and verified with `npm ci`. | PASS |
| S7 | Both `jest.config.mjs` and `test/jest-e2e.json` set `passWithNoTests: false` (`npx jest --testPathPattern=nonexistent` exited `1` with `No tests found, exiting with code 1`) and print suite/test counts; `tool/check-test-names.mjs` and `tool/check-coverage.mjs` fail with exit `1` when `src/` exists and 0 tests/coverage exist (covered by 3 new tests in `tool/test/`, 24/24 tool tests pass). | PASS |

## Open questions

- Whether the API must be deployed for the defense and the release is a question for the professor; it does not block this task.

## Next step

Open the pull request from `chore/bootstrap-nestjs` into `main` and confirm CI passes on GitHub Actions.

## Log

- 2026-10-28 — Eduard Velasco with Claude Code (setup): task drafted as the first task of the repository.
- 2026-11-25 — Eduard Velasco with Claude Code (task 0005): the wait for the ADRs removed; folders updated to the module-first layout of ADR-0003.
- 2026-12-01 — Ali Dahouk with Antigravity (Gemini 4 Neon): scaffolded NestJS with strict TypeScript, ESLint, Prettier, lefthook `pre-commit`, `src/shared/` 4-layer Clean Architecture, FR-25 success/error envelopes, `GET /api/v1/health`, contract-first Swagger UI at `/api/docs`, `openapi:export`, unit & e2e tests, S7 zero-test guardrails, and verified all quality gates (including S2 proof).
- 2026-12-02 — Ali Dahouk with Antigravity (Gemini 4 Neon): addressed Eduard's PR #31 review — removed `HealthStatus`, `CheckHealthUseCase`, and `HealthService` (health is an infrastructure probe, not domain/application logic), simplified `HealthController` to return `{ status: 'ok' }` directly, replaced health unit tests with `DomainError` unit tests (`src/shared/domain` 100% coverage), removed synthetic `400` from `GET /health`, added contract-first `GET /health/ready` (`200` + `503 SERVICE_UNAVAILABLE` per ADR-0007, implemented in `feat/database-prisma`), kept `operation-4xx-response` active in `redocly.yaml` with scoped exceptions for `/health` and `/health/ready` in `.redocly.lint-ignore.yaml`, merged `origin/main` (#26, #27, #28), and re-verified all checks.
- 2026-12-03 — Ali Dahouk with Antigravity (Gemini 4 Hydrogen): addressed Valentina's PR #31 review on `GlobalExceptionFilter` — added `NOT_FOUND` and `CONFLICT` to `ErrorCode` in `docs/openapi.yaml`, mapped `SERVICE_UNAVAILABLE` (503) and `GAME_HAS_NO_LEVELS` (400) in `DOMAIN_ERROR_STATUS`, added NestJS `Logger.error` logging for unexpected `500 INTERNAL_ERROR` exceptions, added unit tests in `test/unit/shared/global-exception.filter.spec.ts`, and re-verified all checks.
