# 0017 — OpenAPI 3.1 contract verification suite, Render deployment docs, and final documentation closure

- **Status:** In review — ready for PR on `chore/deploy-and-contracts`
- **Owner:** Ali Dahouk
- **Branch / PR:** `chore/deploy-and-contracts` (PR #41, final backend PR)
- **Requirements:** C-09, C-10, C-13, C-18, C-23, C-24, C-26, C-28, C-29, C-31, FR-20, FR-21, FR-22, FR-23, FR-24, FR-25, NFR-02, NFR-06
- **ADRs:** 0002 (NestJS, PostgreSQL, Prisma), 0003 (Clean Architecture modules & layers), 0004 (contract-first generic `gameId` model), 0006 (ADMIN-only level changes), 0007 (cloud deployment provider — Render + Neon), 0008 (offline play, P-1 server-side progress merge, incremental level sync), 0009 (tactical DDD without strategic DDD)

## Objective

Close the backend implementation with three final deliverables:
1. An automated OpenAPI 3.1 contract verification e2e suite (`test/e2e/openapi-contract.e2e-spec.ts` backed by `OpenApiContractValidator` and `OpenApiContractTestApi` in `test/support/`) that runs real HTTP flows across all four modules (`health`, `auth`, `levels`, `progress`, and `leaderboards`) on NestJS + `PGliteTestDatabase` and validates every returned JSON payload against `docs/openapi.yaml` and `docs/schemas/level.schema.json` using `yaml` + `Ajv2020`.
2. Verified Render cloud deployment documentation in `README.md` (`ADR-0007`: Build Command, Start Command, Health Check Path, and all 9 required environment variables without real secrets) aligned with `.env.example`.
3. Final documentation closure: align `docs/adr/0008-offline-sync.md` to decision P-1 (`stats` key-to-integer maps and `achievedAt` instead of legacy `highScore`/`highScoreAt`), retain the P-1 `docs/diagrams/er-diagram.png` rendered in PR #42 (`odd/tasks/0016-render-er-diagram.md`), record this closing task in `odd/tasks/0017-deploy-and-contracts.md`, and update the `AI_USAGE.md` log (leaving *Critical evaluation* as `TODO` for joint closure by all three team members at the end of the project).

## Problem

Although unit, PGlite integration, and module-level HTTP e2e tests cover every business module (`0010`–`0015`), three closing gaps remained before final backend delivery:
1. No automated provider contract suite validated live HTTP JSON responses from every endpoint and error code (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `503`) directly against the compiled schemas of `docs/openapi.yaml` and `docs/schemas/level.schema.json`.
2. `README.md` still contained a `TODO` placeholder under *Deployment* and omitted `JWT_EXPIRES_IN` and the verified Render commands (`ADR-0007`).
3. `docs/adr/0008-offline-sync.md` still referenced pre-P-1 `highScore`/`highScoreAt` fields, and `AI_USAGE.md` needed entry `0017` for this PR (while keeping *Critical evaluation* as `TODO` for joint closure by all three team members at the end of the project). (The P-1 re-render of `docs/diagrams/er-diagram.png` landed in PR #42 as `odd/tasks/0016-render-er-diagram.md` and is retained from `origin/main`.)

## Scope

- In scope:
  - OpenAPI 3.1 contract validator (`test/support/openapi-contract-validator.ts`) resolving local `#/components/responses/...`, `#/components/schemas/...`, and relative `./schemas/level.schema.json` `$ref`s with `yaml`, `Ajv2020`, and `ajv-formats` (`addFormats(ajv)`), providing `validateRequest`, `validateResponse`, and `validateAllExamples`.
  - OpenAPI contract Testing API (`test/support/openapi-contract.test-api.ts`) booting Nest `AppModule` over `PGliteTestDatabase` with a fixed clock and runtime-generated JWT secret (zero hardcoded secrets), validating every outgoing `POST`/`PUT` request body before sending.
  - OpenAPI contract e2e suite (`test/e2e/openapi-contract.e2e-spec.ts`) exercising all 11 documented operations (`GET /health`, `GET /health/ready`, `POST /auth/register`, `POST /auth/login`, `GET /levels`, `POST /levels`, `PUT /levels/{levelId}`, `PUT /progress/sync`, `GET /progress`, `GET /leaderboards/{gameId}`, `GET /leaderboards/{gameId}/levels/{levelId}`), all documented error envelopes (`400`, `401`, `403`, `404`, `409`, `503`), all `example`/`examples` in `docs/openapi.yaml` (requests and responses), and a self-check proving invalid envelopes are rejected.
  - Verified Render deployment configuration and full 9-variable table in `README.md` and `.env.example` (zero real secrets).
  - P-1 alignment in `docs/adr/0008-offline-sync.md` (`stats` + `achievedAt`, `VariantStatsConfig`, `GameResult.isBetterThan`, `LevelResult.isBetterThan`, `mergeTieBreakers`, `SubmittedStatsMap`).
  - `odd/tasks/0017-deploy-and-contracts.md` and `AI_USAGE.md` (row `0017` + detail, leaving *Critical evaluation* as `TODO` for joint team closure at the end of the project).
- Out of scope: client Pact consumer files (published from `hexablock-app` once client contract tests are exported); `docs/diagrams/er-diagram.png` regeneration (completed in PR #42 / `odd/tasks/0016-render-er-diagram.md` and kept via `origin/main` merge).

## Specs

- **S1** (C-24, C-26, FR-20 to FR-25, ADR-0004): `test/e2e/openapi-contract.e2e-spec.ts` validates live HTTP responses from all 11 operations and all error statuses (`400`, `401`, `403`, `404`, `409`, `503`) against `docs/openapi.yaml` and `docs/schemas/level.schema.json` using `Ajv2020` and `yaml`, following `Test -> Testing API -> Object Mother`, AAA, and `should_<result>_when_<condition>` naming.
- **S2** (C-28, C-29, C-31, NFR-06e, ADR-0007): `README.md` documents the verified Render Build Command, Start Command, Health Check Path (`/api/v1/health/ready`), keep-alive vs. readiness guidance, and all 9 required environment variables (`NODE_ENV`, `PORT`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `ADMIN_EMAIL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`) aligned with `.env.example` and containing zero real secrets.
- **S3** (C-09, C-10, C-18, ADR-0008, P-1): `docs/adr/0008-offline-sync.md` is aligned to P-1 (`stats` + `achievedAt`, zero `highScore`/`highScoreAt` remnants); `docs/diagrams/er-diagram.png` retains the P-1 PlantUML export merged from `origin/main` (PR #42); `odd/tasks/0017-deploy-and-contracts.md` and `AI_USAGE.md` (entry `0017`, leaving *Critical evaluation* as `TODO` for joint closure by all three team members at the end of the project) are updated without reformatting prior rows.
- **S4** (C-13, C-23, C-24): All 10 mandatory repository quality gates pass cleanly.

## Allowed edit surfaces

- `test/support/openapi-contract-validator.ts`
- `test/support/openapi-contract.test-api.ts`
- `test/e2e/openapi-contract.e2e-spec.ts`
- `README.md`
- `.env.example`
- `docs/adr/0008-offline-sync.md`
- `odd/tasks/0017-deploy-and-contracts.md`
- `AI_USAGE.md`

## Tasks

- [x] **T1** (S1) Implement `OpenApiContractValidator` (`test/support/openapi-contract-validator.ts`) resolving local and `./schemas/level.schema.json` `$ref`s with `yaml` and `Ajv2020`.
- [x] **T2** (S1) Implement `OpenApiContractTestApi` (`test/support/openapi-contract.test-api.ts`) and `test/e2e/openapi-contract.e2e-spec.ts` covering all 11 endpoints, error envelopes (`400`/`401`/`403`/`404`/`409`/`503`), and a negative validator self-check.
- [x] **T3** (S2) Document verified Render Build Command, Start Command, Health Check Path, and all 9 environment variables in `README.md` and refine `.env.example`.
- [x] **T4** (S3) Align `docs/adr/0008-offline-sync.md` to P-1 (`stats` + `achievedAt`), keep `origin/main`'s P-1 `docs/diagrams/er-diagram.png` (PR #42), create `odd/tasks/0017-deploy-and-contracts.md`, and update `AI_USAGE.md` (entry `0017`, leaving *Critical evaluation* as `TODO` for joint team closure).
- [x] **T5** (S4) Run all 10 mandatory verification commands and record exact evidence.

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
| S1 | `test/e2e/openapi-contract.e2e-spec.ts` runs **46** AAA e2e contract tests against NestJS + `PGliteTestDatabase` using `Ajv2020` + `ajv-formats`, validating every outgoing request body (`validateRequest`), every live response across all 11 OpenAPI operations (`health`, `health/ready`, `auth/register`, `auth/login`, `levels` GET/POST/PUT, `progress` GET/PUT sync, `leaderboards` global and per-level) and all error codes (`400`, `401`, `403`, `404`, `409`, `503`), every documented `example`/`examples` in `docs/openapi.yaml`, plus a negative self-check confirming non-conforming payloads fail validation. | PASS |
| S2 | `README.md` *Deployment* documents the verified Render Build Command (`npm ci --include=dev && npm run build`), Start Command (`npx prisma migrate deploy && npm run db:seed && npm run start:prod`), Health Check Path (`/api/v1/health/ready`), keep-alive guidance (`/api/v1/health`), and all 9 environment variables aligned with `.env.example` with zero real secrets. | PASS |
| S3 | `docs/adr/0008-offline-sync.md` aligns all merge rules, timestamp validation, and consequences to P-1 (`stats` + `achievedAt`, `VariantStatsConfig`); `docs/diagrams/er-diagram.png` retains the P-1 PlantUML render from PR #42 (`origin/main`, visually confirmed to show `games.stats_config`, `game_progress.stats`/`achieved_at`/`updated_at`, and `level_progress.stats`/`achieved_at`/`updated_at`); `AI_USAGE.md` preserves entry `0016` from `origin/main`, appends entry `0017` without reformatting prior rows, and leaves *Critical evaluation* as `TODO` for joint closure by all three team members at the end of the project. | PASS |
| S4 | All 10 mandatory quality gates pass cleanly: `lint --max-warnings=0` (0 errors, 0 warnings), `format:check` (all files formatted), `build` (clean), `npm test -- --coverage` (30 suites / 292 tests), `npm run test:e2e` (7 passed + 1 skipped local concurrency suite / 130 passed + 2 skipped tests), `check:openapi` (0 errors / 0 warnings), `check-architecture.mjs` (5/5 OK), `check-test-names.mjs` (424 tests OK), `check-coverage.mjs` (`src/shared/domain` 94.8%, `src/shared/application` 100.0%, `src/modules/*/domain` 93.9%, `src/modules/*/application` 99.0%), and `check-levels.mjs` (27 valid / 10 invalid fixtures rejected). | PASS |

## Open questions

- None.

## Next step

Commit changes on `chore/deploy-and-contracts`, open the final backend PR into `main`, verify CI passes on GitHub Actions, and trigger the Render deployment from `main`.

## Log

### Round 1 (`68be71c`, 2026-12-08) — Prompt verbatim (Spanish)

> Trabaja en `hexablock-api` sobre la rama `chore/deploy-and-contracts` (creada desde `main` ya actualizado con PR #39 y PR #40 `feat/leaderboards`). Tu objetivo es cerrar el último PR del backend (`odd/tasks/0016-deploy-and-contracts.md`): 1. Pruebas de contrato OpenAPI / provider sobre los endpoints reales (auth, levels, progress, leaderboards, health) usando `test/e2e/openapi-contract.e2e-spec.ts` sobre NestJS + `PGliteTestDatabase` + `ajv` resolviendo `$ref` locales con `yaml` + `ajv`, con Testing APIs, patrón AAA y nombres `should_<resultado>_when_<condicion>`. 2. Documentación y verificación de despliegue en Render (`README.md`: Build Command `npm ci --include=dev && npm run build`, Start Command `npx prisma migrate deploy && npm run db:seed && npm run start:prod`, Health Check Path `/api/v1/health/ready`, variables de entorno requeridas sin secretos reales). 3. Cierre documental final: alinear `docs/adr/0008-offline-sync.md` a P-1 (`stats` y `achievedAt`), re-exportar `docs/diagrams/er-diagram.png` si es posible o dejarlo anotado, crear la ficha de tarea, agregar la entrada en `AI_USAGE.md` sin reformatear filas previas y actualizar *Critical evaluation*, correr las 10 verificaciones obligatorias y dejar todo sin commitear.

- 2026-12-08 — Ali Dahouk with Antigravity (Gemini 4 Neon): created `OpenApiContractValidator` (`test/support/openapi-contract-validator.ts`), `OpenApiContractTestApi` (`test/support/openapi-contract.test-api.ts`), and `test/e2e/openapi-contract.e2e-spec.ts` (45 contract e2e tests covering all 11 endpoints and error codes `400`/`401`/`403`/`404`/`409`/`503` via `yaml` + `Ajv2020`); updated `README.md` and `.env.example` with the verified Render configuration and all 9 environment variables (`ADR-0007`); aligned `docs/adr/0008-offline-sync.md` to P-1 (`stats` + `achievedAt`); created task document and updated `AI_USAGE.md`.

### Round 2 (`58f7d7e` + `bf96132`, 2026-12-09) — Prompt verbatim (Spanish)

> Trabaja en `hexablock-api` sobre la rama `chore/deploy-and-contracts` (PR #41). La rama ya tiene el commit `68be71c` con la suite inicial `openapi-contract.e2e-spec.ts`, `docs/adr/0008-offline-sync.md` alineado a P-1, la doc de Render en `README.md` y la evaluación en `AI_USAGE.md`. NO rehagas nada de eso; aplica únicamente estos 4 ajustes incrementales de `A-ali-41-y-despliegue.md`: 1. Merge de `origin/main` (sin rebase) quedándote con `docs/diagrams/er-diagram.png` de `main`, renombrar `odd/tasks/0016-deploy-and-contracts.md` a `odd/tasks/0017-deploy-and-contracts.md` (actualizando el número dentro del archivo y en `AI_USAGE.md`), y conservar ambas entradas en `AI_USAGE.md` reemplazando el texto pendiente de Team modifications por los cambios de esta revisión. 2. Instalar `npm i -D ajv-formats`, reemplazar las regex manuales de `email`, `uuid` y `date-time` por `addFormats(ajv)`, agregar `validateRequest(path, method, body)` en `OpenApiContractValidator` y llamarlo antes de enviar cada cuerpo en `openapi-contract.e2e-spec.ts`, más un test nuevo (`should_..._when_...`, patrón AAA) que recorra todos los `example` y `examples` de `docs/openapi.yaml` (requests y responses) y compruebe que validan contra su esquema. 3. Ajustar solo esas 2 líneas en `README.md` (`*Contract:*` y `Deployed at https://hexablock-api-200z.onrender.com/api/v1. Architecture documentation and diagrams are in progress.`). 4. Ejecutar y reportar conteos exactos de los 10 checks obligatorios y dejar sin commitear.

- 2026-12-09 — Ali Dahouk with Antigravity (Gemini 4 Neon): merged `origin/main` (PR #42 `docs/render-diagrams`), kept `origin/main`'s P-1 `docs/diagrams/er-diagram.png`, renumbered this task from `0016` to `0017` (`odd/tasks/0017-deploy-and-contracts.md`), resolved `AI_USAGE.md` preserving both `0016` and `0017`, installed `ajv-formats`, added `validateRequest` and documented-examples contract validation (46 contract tests), and updated the two requested lines in `README.md`.

### Round 3 (`62e761f`, 2026-12-09) — Prompt verbatim (Spanish)

> Aplica en `chore/deploy-and-contracts` (PR #41) los puntos de documentación pedidos en el review de Valentina: 1. En `README.md` (*Deployment*), quitar `auto-deploy after green CI` y `Protected branch requiring all CI quality gates` para describir solo el auto-deploy directo actual hasta que entre Parte C. 2. En `AI_USAGE.md` (*Critical evaluation*), restaurar `Approximate share of code with AI assistance` a `TODO` para cerrarlo entre los tres al final. 3. Registrar los prompts verbatim en `odd/tasks/0017-deploy-and-contracts.md` y sus traducciones en `AI_USAGE.md`.

- 2026-12-09 — Ali Dahouk with Antigravity (Gemini 4 Neon): updated `README.md` (*Deployment*) and restored *Critical evaluation* to `TODO` in `AI_USAGE.md` per Valentina's PR #41 review, then applied Eduard's follow-up review (R1: full verbatim Spanish prompts in `0017-deploy-and-contracts.md` aligned with the 3 English translations in `AI_USAGE.md`; R2: removed remaining claims that *Critical evaluation* was closed in this PR).
