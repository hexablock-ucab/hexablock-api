# 0021 — Harden API test suite and OpenAPI contract (C-23, C-24, C-26)

- **Status:** In review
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

| Spec | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Verdict |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| S1   | Baseline on Windows: 80 failed, 4 passed, 2 skipped (86 total, `spawn EINVAL`). After fix: 84 passed, 0 failed, 2 skipped (86 total).                                                                                                                                                                                                                                                                                                                                            | Pass    |
| S2   | `test/e2e/test-variant-genericity.e2e-spec.ts` passes (2/2 tests) with `git diff origin/main -- src/` empty.                                                                                                                                                                                                                                                                                                                                                                     | Pass    |
| S3   | Unit tests cover 26 suites (272 tests) after removing disallowed trivial/guard/controller specs while retaining `loadJwtConfig` unit tests (`test/unit/accounts/jwt-config.spec.ts`) and adding `Basic` scheme, unknown role (`SUPERUSER`), and non-UUID `sub` 401 tests in `test/e2e/accounts.e2e-spec.ts`; `node tool/check-coverage.mjs` passes (`src/shared/domain` 94.8%, `src/shared/application` 99.3%, `src/modules/*/domain` 93.9%, `src/modules/*/application` 99.0%). | Pass    |
| S4   | All setup sync calls in `test/e2e/progress.e2e-spec.ts` use `givenSyncedProgress(...)`; every test executes a single `when` act.                                                                                                                                                                                                                                                                                                                                                 | Pass    |
| S5   | `docs/openapi.yaml` passes `npm run check:openapi`; `test/e2e/progress.e2e-spec.ts` passes (92 passed + 2 skipped = 94 total e2e tests across 8 suites).                                                                                                                                                                                                                                                                                                                         | Pass    |
| S6   | `AGENTS.md` §5 and `README.md` updated to the shared OpenAPI 3.1 contract; zero remaining references to Pact.                                                                                                                                                                                                                                                                                                                                                                    | Pass    |

## Open questions

None.

## Next step

Review and merge paired draft PRs on `test/openapi-contract` in `hexablock-api` and `hexablock-app` (once `hexablock-api` PR merges to `main`, refresh `packages/hexablock_adapters/test/contract/openapi.yaml` in `hexablock-app` if `docs/openapi.yaml` changed).

## Log

- 2026-12-09 09:45 — Eduard Velasco (prompt verbatim):

  > Eres quien deja las pruebas de la api impecables y verifica el contrato entre el cliente y la api. Hay dos PR, uno por repositorio, con la misma rama `test/openapi-contract` y enlazados en sus descripciones:
  >
  > - api: carpeta C:\Users\Usuario\Documents\Proyectos\hexablock\hexablock-api. Crea la rama desde origin/main actualizado: git fetch origin; git checkout -b test/openapi-contract origin/main
  > - app: carpeta C:\Users\Usuario\Documents\Proyectos\hexablock\hexablock-app-contract, que ya está en esa rama.
  >
  > REGLAS COMUNES
  >
  > - Entrega y defensa: lunes 14-12-2026. Calidad primero: si una opción es más rápida pero peor, haz la mejor.
  > - Antes de editar un repositorio, lee su AGENTS.md y síguelo. El enunciado (hexablock-workspace/context/proyecto/ENUNCIADO_HexaBlockSuite_v1.0.md) manda sobre todo; después, las reglas de main del repositorio.
  > - Todo lo que entra a los repositorios (código, commits, PR, docs, AI_USAGE.md) va en inglés. Commits con Conventional Commits y el pie "Co-Authored-By:" del modelo real que lo escribió.
  > - Cada repositorio: abre una tarea ODD nueva en odd/tasks/ (el siguiente número libre, contando main y los PR abiertos) y añade su entrada en AI_USAGE.md (herramienta y modelo reales).
  > - Haz commit y push al cerrar cada paso.
  > - Antes de cada push, en verde los chequeos del AGENTS.md §9 de ese repositorio (en la api: lint, format, build, npm test, npm run test:e2e, node tool/check-architecture.mjs, node tool/check-test-names.mjs; en la app: flutter analyze, las pruebas de los paquetes que toques, node tool/check-architecture.mjs).
  > - Nunca push a main, nunca force-push, nunca --no-verify, nunca git reset --hard, nunca debilitar la CI ni el ruleset. No borres ramas remotas.
  > - PR contra main, en borrador, con título Conventional Commits. En la descripción: qué hiciste, qué probaste, qué falta y los riesgos. Si algo te bloquea de verdad (una decisión de diseño que no está en las fuentes), no inventes: déjalo en la descripción bajo "Open questions for Eduard" y sigue con lo demás.
  > - No toques src/ de la api ni lib/ de la app: otras tareas los están cambiando.
  >
  > PARTE 1: API, PRUEBAS (empieza aquí)
  >
  > 1. Las pruebas de integración no corren en Windows. Hoy 80 de 86 fallan con spawn EINVAL: desde Node 18.20.2 y 20.12.2 (CVE-2024-27980), execFile no puede lanzar un .cmd sin shell, y test/support/pglite-database.ts lanza prisma.cmd. Cámbialo por execFileAsync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], <las mismas opciones>). No uses shell: true. Comprueba que npm run test:e2e pasa en Windows y anota el resultado en el PR.
  > 2. Una variante de prueba demuestra la genericidad. Escribe una prueba de integración nueva en test/e2e/, con un Testing API y un Object Mother como las demás. Inserta en la tabla games de la base de prueba una variante que no es de las cuatro: test-variant, modo ENDLESS, con su propio VariantStatsConfig (una estadística score, mayor gana). Con dos jugadores, sincroniza progreso por HTTP y lee GET /leaderboards/test-variant: el orden debe ser el correcto. No cambies nada de src/ para que pase; esa es la evidencia de que una quinta variante solo añade datos. Mira en prisma/seed.ts cómo se insertan las variantes para usar la misma forma.
  > 3. Quita las pruebas que AGENTS.md §5 manda no escribir (tabla "What is tested": los constructores triviales no se prueban solos; los guards y el filtro se prueban por su endpoint).
  >    - Borra test/unit/shared/domain-error.spec.ts, test/unit/shared/service-unavailable.error.spec.ts, test/unit/shared/health.controller.spec.ts y test/unit/shared/nest-use-case-logger.spec.ts.
  >    - test/unit/accounts/jwt-auth.guard.spec.ts: antes de borrarla, comprueba que las pruebas e2e tienen el 401 con token ausente, inválido y caducado. Si alguno falta, llévalo a la e2e de ese endpoint y después borra el archivo.
  >    - test/unit/shared/global-exception.filter.spec.ts: deja solo la prueba de un error desconocido que responde 500 sin detalle interno, que la e2e no puede provocar, con un comentario que lo diga. Borra las demás.
  >    - No toques value-objects.spec.ts, progress-value-objects.spec.ts ni user-id.spec.ts: prueban algoritmos propios.
  > 4. Un solo acto por prueba. En test/e2e/progress.e2e-spec.ts (líneas 64-178) hay pruebas con dos whenPutProgressSync seguidos; el primero es preparación. Añade givenSyncedProgress(...) al Testing API de progreso y úsalo en el primero, para que quede un solo when.
  > 5. El contrato de details[].field. La app depende de que un error de sincronización traiga field como ruta JSON con índice (levels[1].stats.stars, levels[0].levelId, levels[0].achievedAt) para quitar del lote el nivel rechazado, y openapi.yaml no lo define. En docs/openapi.yaml, describe ErrorDetail.field: "JSON path of the rejected field; elements of levels carry their index, e.g. levels[1].stats.stars". Añade una prueba e2e que lo compruebe en los tres casos. Si el PR #41 ya está en main, pon la prueba en openapi-contract.e2e-spec.ts; si no, en progress.e2e-spec.ts.
  > 6. AGENTS.md §5, "Contract tests": hoy dice que la api verifica un Pact del cliente, y no existe ninguno. Cámbialo a propósito y dilo en el PR. Texto nuevo: "The contract is docs/openapi.yaml. The API's e2e suite validates every request, every response and every example against it. The app's adapter tests validate against a copy of the same file, and the app's CI fails if that copy differs from the API's main. This schema-based check is the equivalent tool C-26 allows; Pact was not adopted because pact_dart needs a native library." Si el README de la api todavía menciona un Pact, cámbialo igual.
  >
  > PARTE 2: APP, CONTRATO POR ESQUEMA COMPARTIDO (en hexablock-app-contract)
  > Hoy packages/hexablock_adapters/test/remote/openapi_contract_test.dart (líneas 12-33) reescribe a mano las reglas del contrato con expresiones regulares, sobre respuestas inventadas. Si la api cambia un campo, la prueba sigue en verde.
  >
  > 1. Copia docs/openapi.yaml de main de la api a packages/hexablock_adapters/test/contract/openapi.yaml, sin cambiar nada.
  > 2. Reescribe openapi_contract_test.dart para que lea esa copia (paquete yaml) y valide con un validador de JSON Schema 2020-12 (paquete json_schema, como dependencia de desarrollo; justifícala en el PR): cada cuerpo que envían los cuatro gateways (http_account_gateway.dart, http_progress_gateway.dart, http_leaderboard_gateway.dart, http_level_gateway.dart) contra el requestBody de su operación, y cada respuesta de ejemplo del contrato que los gateways leen. Borra las expresiones regulares escritas a mano. Sigue la arquitectura de pruebas de la app (Testing API, Object Mother, AAA, nombres).
  > 3. La CI falla si la copia se separa del original: añade un script en tool/, en el lenguaje que ya usen los scripts de ese directorio, que descargue https://raw.githubusercontent.com/hexablock-ucab/hexablock-api/main/docs/openapi.yaml y lo compare con la copia. Si difieren, falla con un mensaje que diga cómo actualizarla. Añádelo como paso del workflow de CI de la app.
  > 4. En la descripción de los dos PR, enlaza el otro y explica que juntos son el contrato de C-26 (decisión P-3 del equipo).
  >
  > AL TERMINAR
  > Escribe un resumen corto en español: qué hiciste en cada repositorio con los enlaces a los dos PR, los números reales de las pruebas antes y después, y lo que no pudiste hacer y por qué.

- 2026-12-09 09:53 — Commit `2219020`: fixed PGlite Windows `spawn EINVAL` (80 failed -> 84 passed, 2 skipped).
- 2026-12-09 10:02 — Commit `888941c`: added `test-variant` genericity e2e suite (2 tests, zero `src/` changes).
- 2026-12-09 10:05 — Commit `911467d`: removed redundant unit specs and unused test APIs; kept unhandled-500 test in `global-exception.filter.spec.ts` (292 -> 267 unit tests, coverage >= 93.9%).
- 2026-12-09 10:08 — Commit `d7ad982`: refactored `progress.e2e-spec.ts` to single-act via `givenSyncedProgress(...)`.
- 2026-12-09 10:21 — Commit `57141d8`: documented indexed `ErrorDetail.field` in `docs/openapi.yaml`, verified all 3 indexed paths in `progress.e2e-spec.ts` (89 passed, 2 skipped e2e tests), and added OpenAPI 3.1 sibling descriptions on level requestBody refs so Redocly CLI validates examples on Windows without colliding on `level.schema.json`'s `$id`.
- 2026-12-09 10:25 — Commit `df83616`: replaced Pact wording in `AGENTS.md` §5 and `README.md`, added ODD task and `AI_USAGE.md` entry; opened draft PR #46 paired with `hexablock-app#54`.
- 2026-12-09 11:27 — Eduard Velasco (review follow-up prompt verbatim):
  > La revisión de tus dos PR (api #46 y app #54) pidió cambios. Léelos con gh pr view 46 --comments y gh api repos/hexablock-ucab/hexablock-api/pulls/46/reviews (igual en hexablock-app con el 54). Corrige estos cuatro puntos, cada uno en su commit, y haz push al cerrar cada uno:
  >
  > 1. Api #46: al borrar jwt-auth.guard.spec.ts se perdieron reglas que ninguna e2e cubre: TTL por defecto y rechazo de JWT_EXPIRES_IN inválido (loadJwtConfig), rechazo de rol desconocido o de sub que no es UUID, y esquema Basic. Pásalas a e2e o recupera una prueba unitaria de esas reglas, como indica la revisión. Test en rojo primero cuando haya comportamiento.
  > 2. Api #46: el número ODD 0019 choca con el del #44. Renómbralo a 0021 (el #45 usa 0020) y actualiza el índice y las referencias.
  > 3. Los dos PR: copia el prompt tal cual en el ODD y en AI_USAGE.md, sin parafrasear; quita "Pending" de "Team modifications" y añade la fila del índice que falta.
  > 4. App #54: añade json_schema, yaml y sus tres dependencias transitivas a THIRD_PARTY_NOTICES.md con su licencia, y pon esa tabla en la descripción del PR.
  >    No toques nada más. No resuelvas todavía los conflictos con #41, #44 y #45: dime cuando termines y los resolvemos al fusionar. Responde en cada PR punto por punto, en inglés, y dame un resumen corto en español.
- 2026-12-09 11:34 — Commit `78bd471`: restored `loadJwtConfig` unit tests (`test/unit/accounts/jwt-config.spec.ts` + `JwtConfigTestApi`) and added `Basic` scheme, unknown `SUPERUSER` role, and non-UUID `sub` 401 e2e tests in `test/e2e/accounts.e2e-spec.ts` (26 suites / 272 unit tests; 92 passed + 2 skipped e2e tests).
- 2026-12-09 11:38 — Commit `868809b`: renumbered ODD task from `0019` to `0021` to avoid PR #44 collision.
- 2026-12-12 — Task prompt for the merge with `main`, written by Eduard Velasco's orchestrating Claude Code session (verbatim):
  > get PR api#46 (draft, "harden API test suite and align shared OpenAPI 3.1 contract") ready for review against today's `main`. Read `AGENTS.md` first. Merge `origin/main` into its branch (no rebase, no force push; do not switch branches in the main checkout), resolve conflicts keeping main's newer behaviour, make `docs/openapi.yaml` match what the code on `main` really serves (also check the pending PR api#55, which retunes Sort levels), and run every check and test. Push, mark it ready only if CI is green, and update the PR body to be accurate. Do not merge it, do not weaken any gate or skip hooks; if something blocks, report it. Finish with a short report, including what app#54 needs from the client side (conflicts, synced contract) so it can be done next.
- 2026-12-13 — Merged `origin/main` (`315e929`) into the branch. Where `main` had extended a test this task removed or trimmed, `main` wins: `global-exception.filter.spec.ts` and `nest-use-case-logger.spec.ts` (with their Testing APIs) stay as on `main`, so S3 no longer trims the filter spec or removes the logger spec. The rules `main` added to `loadJwtConfig` (secret required, at least 32 bytes) moved to `jwt-config.spec.ts`, and the rejection of a token signed with another secret moved to `accounts.e2e-spec.ts`; the guard spec stays removed. S5 keeps the `ErrorDetail.field` description of `main`.
- 2026-12-13 — The merge combined two Windows fixes in `pglite-database.ts` (`node` as executable plus `shell`), which failed on a path with spaces; the `shell` option is removed, and `progress-concurrency.test-api.ts` now starts the Prisma CLI the same way.
- 2026-12-13 — Contract audit against the code: `413 PAYLOAD_TOO_LARGE` added to the five operations with a body and `503 SERVICE_UNAVAILABLE` to the seven database-backed operations outside `auth`. Verdict on Windows: 330 unit tests, 160 endpoint tests (2 skipped without a local PostgreSQL), coverage gate and every check of the CI green.
