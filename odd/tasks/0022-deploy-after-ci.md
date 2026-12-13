# 0022 — Production deployment gated behind CI and ADR-0007 alignment

- **Status:** Verifying — ready for commit and PR on `ci/deploy-after-ci`
- **Owner:** Ali Dahouk
- **Branch / PR:** `ci/deploy-after-ci`
- **Requirements:** C-03, C-13, C-18, C-28, C-29, C-31, FR-25, NFR-02, NFR-06
- **ADRs:** 0002 (NestJS, PostgreSQL, Prisma), 0004 (contract-first OpenAPI 3.1), 0006 (ADMIN-only level changes), 0007 (cloud deployment provider — Render + Neon)

## Objective

Gate production deployments behind the GitHub Actions CI pipeline on pushes to `main` (migrations, idempotent seed, Render deploy hook, and post-deploy `/api/v1/health/ready` verification), verify full row-level idempotency of `prisma/seed.ts`, and align `ADR-0007` (now `Accepted`), `README.md` (*Deployment*), and `docs/openapi.yaml` (`servers`) with the live Render + Neon + UptimeRobot configuration.

## Problem

1. `.github/workflows/ci.yml` validated pull requests and pushes to `main`, but had no `deploy` job behind CI; Render still relied on direct auto-deploy and ran migrations/seed inside `startCommand`, adding database overhead to Render free-tier cold starts.
2. `docs/adr/0007-deployment-provider.md` was still `Proposed` with placeholder monitor wording (`"e.g., UptimeRobot or a scheduled ping"`), `npm run seed`, and pre-CI deployment notes.
3. `README.md` (*Deployment*) described the pre-CI Render start command and `/api/v1/health/ready` as Render's health check path instead of the CI-gated `deploy` job, `Auto-Deploy: Off`, `Start Command: npm run start:prod`, `Health Check Path: /api/v1/health`, UptimeRobot (every 5 minutes), and `production` GitHub Actions environment secrets.
4. `docs/openapi.yaml` still listed the placeholder `https://api.hexablock.example/api/v1` server URL instead of the live Render production base URL `https://hexablock-api-200z.onrender.com/api/v1`.

## Scope

- In scope:
  - Add the `deploy` job to `.github/workflows/ci.yml` behind `quality`, `commits`, and `pr-title`, restricted to `push` on `refs/heads/main`, with `concurrency: { group: deploy-production, cancel-in-progress: false }` (and workflow-level `cancel-in-progress` scoped to `pull_request` so merges to `main` never abort an active deploy), `environment: { name: production, url: https://hexablock-api-200z.onrender.com/api/v1/health }`, `npx prisma migrate deploy`, `npm run db:seed`, Render deploy hook trigger, and post-deploy polling of `GET /api/v1/health/ready` (60 s wait, then every 15 s up to 10 minutes) with zero real secrets.
  - Verify `prisma/seed.ts` idempotency and strengthen the PGlite integration assertion in `test/support/database-prisma.test-api.ts` so it verifies that the complete `games`, `levels` (including `updatedAt`), and `users` (including `userId`, `passwordHash`, `createdAt`) snapshots remain strictly unchanged when `seedDatabase` runs twice in a row.
  - Update `docs/adr/0007-deployment-provider.md` to `Status: Accepted`, date `2026-12-10`, `Deciders: Eduard Velasco, Ali Dahouk, Valentina Maza`, UptimeRobot every 5 minutes on `GET /api/v1/health`, `npm run db:seed`, Render Health Check Path `/api/v1/health`, and CI post-deploy check `/api/v1/health/ready`.
  - Update only the `## Deployment` section of `README.md` with the CI `deploy` job, `production` environment secrets (names only), Render settings (`Auto-Deploy: Off`, `Start Command: npm run start:prod`, `Health Check Path: /api/v1/health`), UptimeRobot (5 min, `/api/v1/health`), production URL, and Swagger UI URL.
  - Update `servers` in `docs/openapi.yaml` to list `https://hexablock-api-200z.onrender.com/api/v1` first and `http://localhost:3000/api/v1` second, removing `https://api.hexablock.example/api/v1`.
  - Record this task in `odd/tasks/0022-deploy-after-ci.md` (with the verbatim prompt in `## Log`) and append an entry to `AI_USAGE.md` without reformatting previous rows or touching *Critical evaluation*.
- Out of scope: changes to `src/`, class/layer diagrams, or sections of `README.md` outside `## Deployment`.

## Specs

- **S1** (C-03, C-13, C-28, NFR-06e): `.github/workflows/ci.yml` triggers on `pull_request` and `push` to `main` and defines job `deploy` with `needs: [quality, commits, pr-title]`, guarded so it runs only on `push` to `refs/heads/main` when `quality` succeeds (while tolerating `skipped` on PR-only `commits` and `pr-title` and respecting `!cancelled()`), with `concurrency: { group: deploy-production, cancel-in-progress: false }`, `environment: { name: production, url: https://hexablock-api-200z.onrender.com/api/v1/health }`, `actions/checkout@v7`, `actions/setup-node@v7` (Node 22, `cache: npm`), `npm ci`, `npx prisma migrate deploy`, `npm run db:seed`, `curl -fsS -X POST "${{ secrets.RENDER_DEPLOY_HOOK_URL }}"`, and a 60 s wait + 15 s polling loop up to 10 minutes on `https://hexablock-api-200z.onrender.com/api/v1/health/ready` that fails unless HTTP `200` is returned, with zero real secrets.
- **S2** (ADR-0002, ADR-0006, ADR-0007): Running `prisma/seed.ts` (`seedDatabase`) twice consecutively on PGlite succeeds without error and leaves every existing row in `games`, `levels` (including `updatedAt`), and `users` (including `userId`, `passwordHash`, `createdAt`) unchanged when nothing changed.
- **S3** (C-18, C-28, C-29, C-31, FR-25, ADR-0007): `docs/adr/0007-deployment-provider.md` is `Accepted` (`2026-12-10`, `Eduard Velasco, Ali Dahouk, Valentina Maza`) and aligned with UptimeRobot (5 min, `GET /api/v1/health`), `npm run db:seed`, Render Health Check Path `/api/v1/health`, and CI post-deploy `/api/v1/health/ready`; `README.md` updates only `## Deployment` with all required Render, CI, secret-name, UptimeRobot, production URL, and Swagger details; `docs/openapi.yaml` lists `https://hexablock-api-200z.onrender.com/api/v1` first and `http://localhost:3000/api/v1` second with `https://api.hexablock.example/api/v1` removed.
- **S4** (C-13, C-18): All mandatory repository verification commands pass cleanly, and `odd/tasks/0022-deploy-after-ci.md` + `AI_USAGE.md` satisfy team traceability rules without modifying `src/`, diagrams, or *Critical evaluation*.

## Allowed edit surfaces

- `.github/workflows/ci.yml`
- `test/support/database-prisma.test-api.ts`
- `docs/adr/0007-deployment-provider.md`
- `README.md` (`## Deployment` section only)
- `docs/openapi.yaml` (`servers` section only)
- `odd/tasks/0022-deploy-after-ci.md`
- `AI_USAGE.md`

## Tasks

- [x] **T1** (S2) Inspect `prisma/seed.ts` for idempotency and strengthen `DatabasePrismaTestApi.whenSeedRunsTwice` to verify full row-level snapshot equality across consecutive seed runs on PGlite.
- [x] **T2** (S1) Add the `deploy` job and safe push-to-main concurrency/condition handling to `.github/workflows/ci.yml` with zero real secrets.
- [x] **T3** (S3) Accept and align `docs/adr/0007-deployment-provider.md`, update `README.md` (*Deployment* only), and update `docs/openapi.yaml` (`servers`).
- [x] **T4** (S4) Create `odd/tasks/0022-deploy-after-ci.md` (with verbatim prompt) and append the `AI_USAGE.md` row and detailed entry without reformatting prior rows or modifying *Critical evaluation*.
- [x] **T5** (S4) Run all mandatory verification commands and record exact results.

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
node --test "tool/test/*.test.mjs"
```

| Spec | Evidence | Verdict |
|---|---|---|
| S1 | `.github/workflows/ci.yml` parses cleanly via `yaml` with jobs `['quality', 'commits', 'pr-title', 'deploy']`; `deploy` declares `needs: [quality, commits, pr-title]`, guards push-to-`main` with `!cancelled()`, `needs.quality.result == 'success'`, and `(success || skipped)` for PR-only `commits`/`pr-title` (preventing GitHub Actions from skipping `deploy` on `push`), sets `concurrency: { group: deploy-production, cancel-in-progress: false }` (and scopes workflow-level `cancel-in-progress` to `pull_request`), targets environment `production` (`https://hexablock-api-200z.onrender.com/api/v1/health`), runs `npm ci`, `npx prisma migrate deploy`, `npm run db:seed`, Render deploy hook `POST`, and polls `/api/v1/health/ready` after 60 s every 15 s up to 10 minutes with zero real secrets. | PASS |
| S2 | Inspected `prisma/seed.ts` (`seedGames` upserts identical catalog columns, `seedLevels` uses `ON CONFLICT ("level_id") DO UPDATE ... WHERE "levels"."version" < EXCLUDED."version"`, `seedAdminUser` returns `false` if email exists) and verified in `test/e2e/database-prisma.e2e-spec.ts` on PGlite (5/5 passing) that two consecutive `seedDatabase` runs with distinct timestamps produce `levelsWritten: 0`, `adminCreated: false`, and byte-for-byte equal `games`, `levels`, and `users` snapshots. | PASS |
| S3 | `docs/adr/0007-deployment-provider.md` is `Accepted` (`2026-12-10`, `Eduard Velasco, Ali Dahouk, Valentina Maza`) aligned to UptimeRobot (`5 min`, `GET /api/v1/health`), `npm run db:seed`, Render `/api/v1/health`, and CI `/api/v1/health/ready`; `README.md` updates only `## Deployment`; `docs/openapi.yaml` lists `https://hexablock-api-200z.onrender.com/api/v1` first and `http://localhost:3000/api/v1` second (validated by `npm run check:openapi` with 0 errors / 0 warnings). | PASS |
| S4 | All mandatory checks pass: `lint --max-warnings=0` (0 errors, 0 warnings), `format:check` (all files formatted), `build` (clean), `npm test -- --coverage` (30 suites, 292 passed), `npm run test:e2e` (7 passed + 1 skipped local concurrency suite, 130 passed + 2 skipped tests), `check:openapi` (0 errors, 0 warnings), `check-architecture.mjs` (5/5 rules OK), `check-test-names.mjs` (424 tests OK), `check-coverage.mjs` (`src/shared/domain` 95.0%, `src/shared/application` 100.0%, `src/modules/*/domain` 93.9%, `src/modules/*/application` 99.2%), `check-levels.mjs` (27 valid / 10 invalid rejected), and `node --test "tool/test/*.test.mjs"` (31/31 pass). Zero changes in `src/` or diagrams. | PASS |

## Open questions

- None.

## Next step

Commit changes on `ci/deploy-after-ci`, open the pull request into `main`, verify CI passes, configure the `production` GitHub Actions environment secrets and Render `Auto-Deploy: Off` / `Start Command: npm run start:prod` / `Health Check Path: /api/v1/health`, and merge to trigger the first CI-gated production deploy.

## Log

### Round 1 (2026-12-10) — Prompt verbatim (Spanish)

```text
Trabaja en `hexablock-api` sobre la rama `ci/deploy-after-ci` (ya creada desde `main` con #41 y #44).

Tu objetivo es implementar la **Parte C** de `A-ali-41-y-despliegue.md` (despliegue detrás de la CI y alineación de ADR-0007, README y OpenAPI).

### Archivos que debes leer primero
1. `.github/workflows/ci.yml`
2. `docs/adr/0007-deployment-provider.md` (y verifica qué script de seed real tiene `package.json`: `db:seed` o `seed`).
3. `README.md` (sección *Deployment*) y `docs/openapi.yaml` (sección `servers`).
4. `prisma/seed.ts` y `odd/tasks/0017-deploy-and-contracts.md` (para el formato; verifica el siguiente número libre en `odd/tasks/` que no choque con `0020` de PR #45, por ejemplo `0021-deploy-after-ci.md` o `0022-deploy-after-ci.md`).

### Qué debes hacer (todo en inglés dentro del repo)
1. **`.github/workflows/ci.yml`:**
   - Agrega el trigger `push: branches: [main]` junto al de `pull_request`.
   - Agrega el job `deploy`:
     - `needs:` con todos los jobs de la CI (`quality`, `commits`, `pr-title` — verifica los nombres exactos de los jobs en `ci.yml`).
     - `if: github.event_name == 'push' && github.ref == 'refs/heads/main'`
     - `concurrency: { group: deploy-production, cancel-in-progress: false }`
     - `environment: { name: production, url: https://hexablock-api-200z.onrender.com/api/v1/health }`
     - Pasos:
       1. `actions/checkout` (misma versión del workflow)
       2. `actions/setup-node` (misma versión Node del workflow + cache npm)
       3. `npm ci`
       4. `npx prisma migrate deploy` usando `DATABASE_URL` y `DIRECT_URL` desde `${{ secrets.* }}`
       5. Ejecutar el script real de seed (`npm run db:seed` o `npm run seed` según `package.json`) usando `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_USERNAME` y `ADMIN_PASSWORD` desde `${{ secrets.* }}`
       6. `curl -fsS -X POST "${{ secrets.RENDER_DEPLOY_HOOK_URL }}"`
       7. Verificación post-despliegue: esperar 60 s y consultar `https://hexablock-api-200z.onrender.com/api/v1/health/ready` cada 15 s hasta por 10 minutos; el job debe fallar si no responde `200` en ese tiempo.
     - **CERO** valores reales ni secretos en el YAML.

2. **Idempotencia de `prisma/seed.ts`:**
   - Verifica en `prisma/seed.ts` y/o con una prueba sobre `PGliteTestDatabase` (o ejecutando el seed dos veces seguidas en entorno local si aplica) que correr el seed 2 veces seguidas no falla ni modifica filas existentes cuando nada cambió; si algo no es idempotente, corrígelo.

3. **Documentación (`ADR-0007`, `README.md`, `docs/openapi.yaml`):**
   - En `docs/adr/0007-deployment-provider.md`:
     - `Status: Accepted`, fecha de hoy (`2026-12-10`), `Deciders: Eduard Velasco, Ali Dahouk, Valentina Maza`.
     - Reemplaza `"e.g., UptimeRobot or a scheduled ping"` por el monitor real (**UptimeRobot, every 5 minutes, `GET /api/v1/health`**).
     - Alinea el script de seed (`npm run db:seed` vs `npm run seed`) y el Health Check Path de Render (`/api/v1/health` para Render y `/api/v1/health/ready` para verificación post-deploy en CI) con lo configurado realmente.
   - En `README.md` (sección *Deployment*):
     - Documenta el job `deploy` detrás de la CI, la lista de environment secrets (`production`, sin valores), los ajustes de Render (`Auto-Deploy: Off`, `Start Command: npm run start:prod`, `Health Check Path: /api/v1/health`), el monitor de UptimeRobot (`5 min`, `/api/v1/health`), la URL de producción (`https://hexablock-api-200z.onrender.com/api/v1`) y Swagger (`https://hexablock-api-200z.onrender.com/api/docs`).
     - No toques otras secciones del README fuera de *Deployment*.
   - En `docs/openapi.yaml` (`servers`):
     - Pon primero `https://hexablock-api-200z.onrender.com/api/v1`, deja el servidor local (`http://localhost:3000/api/v1`) y quita `https://api.hexablock.example/api/v1`.

4. **Trazabilidad (reglas estrictas de Eduard y Valentina):**
   - Crea la ficha ODD (`odd/tasks/0022-deploy-after-ci.md`, evitando chocar con `0020`/`0021`) y pega el prompt completo **verbatim** en `## Log`.
   - En `AI_USAGE.md`, agrega la fila en la tabla índice y su entrada detallada **sin reformatear** filas previas y **sin tocar** *Critical evaluation* (`TODO`).

### Verificación obligatoria antes de terminar
- `npm run lint -- --max-warnings=0`
- `npm run format:check`
- `npm run build`
- `npm test`
- `npm run test:e2e`
- `npm run check:openapi`
- `node tool/check-architecture.mjs`
- `node tool/check-test-names.mjs`

### Restricciones
- **NO** toques `src/` ni los diagramas de clases/capas.
- **NO** ejecutes `git commit` ni `git push`. Déjame todo listo y entrégame el comando `git commit -m "..."` exacto (Conventional Commits con scope `ci`).
```

- 2026-12-10 — Ali Dahouk with Antigravity (Gemini 4 Neon): verified `prisma/seed.ts` idempotency and added full DB snapshot equality assertions to `test/support/database-prisma.test-api.ts`; added the `deploy` job to `.github/workflows/ci.yml` (with explicit handling so skipped PR-only `commits`/`pr-title` jobs do not skip `deploy` on pushes to `main` and workflow-level `cancel-in-progress` applies only to `pull_request`); accepted and aligned `docs/adr/0007-deployment-provider.md`; updated `README.md` (*Deployment* only) and `docs/openapi.yaml` (`servers`); created `odd/tasks/0022-deploy-after-ci.md` and appended the `AI_USAGE.md` entry; ran all mandatory verification checks cleanly.
