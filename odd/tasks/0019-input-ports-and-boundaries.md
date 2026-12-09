# 0019 — Input ports per use case and module boundaries without layer 4

- **Status:** In review
- **Owner:** Valentina Maza
- **Branch / PR:** `refactor/input-ports`
- **Requirements:** C-05, C-08, C-29, NFR-02, NFR-03
- **ADRs:** ADR-0003, ADR-0009

Number 0019: PR #41 takes 0017 and PR #43 takes 0018.

## Objective

Every use case has a named input port that its callers depend on, only the authorization aspect checks the session, a module entry exposes no layer 4, and no class reads a public attribute of another one.

## Problem

- The controllers and the cross-module adapters depended on the generic `IUseCase<TInput, TOutput>`, and `AGENTS.md` §4 said the class implementing a use case is a service (`ProgressService`). The assignment names use cases as classes with `execute` (`ApplyMoveUseCase.execute()`, §3.5), and hexablock-app already uses `I<Name>UseCase` for the port and `<Name>UseCase` for the class (decision D-5 of 2026-12-02). Both repositories should say the same thing at the defense.
- `GetProgressUseCase` and `SyncProgressUseCase` repeated `if (!input.actor) throw new UnauthorizedError()`, which the guard and the authorization aspect already guarantee. Authorization is a cross-cutting concern (C-08), so the use case should not check it again.
- `accounts/index.ts` and `levels/index.ts` re-exported their Nest modules, so layer-3 adapters of `progress` and `levels` depended on layer 4 of other modules. `tool/check-architecture.mjs` did not see it because the rule only matched `../frameworks/`.
- `LevelSchemaValidator.gameId`, `DomainError.code`/`details` and `PaginatedResponse.data`/`pagination` were public attributes read by other classes, against `AGENTS.md` §4 (*Read-only getters*, private fields) and the diagram corrections 1, 3 and 18 of 2026-12-01, which apply to the API too.
- `parseValueObject` was copied in two account use cases and `requireUsername` in the two leaderboard use cases.

## Scope

- In scope: the 12 use cases of `src/modules/*/application/use-cases/`, their callers and Testing APIs; the module entries; the architecture rule and its tests; the five public attributes; the two repeated helpers; `AGENTS.md` §3 and §4, `docs/domain-model.md`, `docs/diagrams/README.md`.
- Out of scope: the `PlayerProgress` aggregate, the leaderboard error for a missing username and the shared result comparison (task 2, the next task); the class model and its images (PR #43, updated by merging `main` into it).

## Specs

- **S1** (C-05, D-5): each use case `<Name>UseCase` implements `I<Name>UseCase` in `application/ports/input/`, which extends `IUseCase<TInput, TOutput>` and declares `execute` with the concrete types. Controllers, cross-module adapters, the composition root and the Testing APIs depend on the port; each port has its injection token.
- **S2** (C-08): the guarded use cases take `AuthenticatedInput` (required `actor`); a call without actor is rejected by the authorization aspect with `UNAUTHORIZED` and never reaches the use case; no use case checks the actor.
- **S3** (C-05, C-29): `src/modules/<module>/index.ts` exports input ports, their types and the guard, never the Nest module. The Nest module and the public tokens leave through `src/modules/<module>/frameworks/index.ts`, imported only by `app.module.ts` and `*.module.ts`. `tool/check-architecture.mjs` fails when an interface adapter reaches `shared/frameworks` or a module's `frameworks`, directly or through an entry that re-exports it.
- **S4** (AGENTS §4): `gameId()`, `code()`, `details()`, `data()` and `pagination()` are queries; the HTTP responses do not change.
- **S5**: `parseValueObject` and `requireUsername` exist once.
- **S6** (notation decisions 1 and 18 of 2026-12-01; AGENTS §4 *one name per concept*): no public static constant (`ProgressMode.endless()`/`levels()`, `ClockSkewTolerance.default()`, private `PageRequest` limits); `GridTopology` declares only operations and `HexTopology` realizes it; `GameHasNoLevelsError` and `LevelNotFoundError` exist once, in `shared/domain`; no field name starts with `_`.

## Allowed edit surfaces

- `src/`, `test/unit/`, `test/support/`, `tool/check-architecture.mjs`, `tool/architecture-rules.json`, `tool/test/check-architecture.test.mjs`
- `AGENTS.md` (§3 module entry, §4 naming rule and role table, §5 wording), `docs/domain-model.md`, `docs/diagrams/README.md`, `docs/openapi.yaml` (the `LEVEL_NOT_FOUND` example), `README.md`, `docs/adr/0010-two-entries-per-module.md` (new)
- `AI_USAGE.md`, this file

## Tasks

- [x] **T1** (S3) Red tests for the rule, then the rule; run it on `main` before fixing (it fails, see the log).
- [x] **T2** (S3) Move the Nest modules and tokens to `<module>/frameworks/index.ts`.
- [x] **T3** (S1) Input ports, callers on the ports; `AGENTS.md` and docs.
- [x] **T4** (S2) Red test for `AuthenticatedInput`, then remove the checks.
- [x] **T5** (S4) Queries instead of public attributes.
- [x] **T6** (S5) One place for each helper.
- [x] **T7** `AI_USAGE.md` entry.
- [x] **T8** (S6) Eduard's review of PR #43, group D: static constants, `GridTopology`, the duplicated errors and the field names.
- [x] **T9** (S3) Eduard's review of this PR: red tests with a backslash separator, then the separator-free path check (R1); ADR-0010 and the documents that named one entry (R4); the redundant test and the verbatim prompts (R5).

## Verification

```bash
npm run lint -- --max-warnings=0
npm run format:check
npm run build
npm test -- --coverage
node tool/check-architecture.mjs
node tool/check-test-names.mjs
node tool/check-coverage.mjs
node --test "tool/test/*.test.mjs"
node tool/check-levels.mjs
npm run check:openapi
```

`npm run test:e2e` could not run in the workspace (the Prisma engines cannot be downloaded there); CI runs it.

| Spec | Evidence | Verdict |
|---|---|---|
| S1 | 12 ports in `application/ports/input/`; `grep IUseCase<` finds it only in `shared/application` and the ports; build and 292 unit tests pass | Pass |
| S2 | `should_reject_with_unauthorized_when_actor_is_missing`; `should_be_rejected_by_the_authorization_aspect_when_actor_is_missing` (get and sync progress) also assert the use case was not reached | Pass |
| S3 | Seven new `check-architecture` tests, two with a backslash separator as on Windows (31 tool tests pass); the rule reports 5 violations on `main` and none after T2 | Pass |
| S4 | Build, lint and the unit tests of the filter and the interceptor pass; the e2e and contract suites in CI check the bodies | Pass in the workspace; e2e in CI |
| S5 | `parse-value-object.ts` and `require-username.ts`; the account and leaderboard tests pass | Pass |
| S6 | `grep 'public static readonly'` and `grep 'private readonly _'` find nothing in `src/`; build and 292 tests pass; `npm run check:openapi` passes with the corrected example | Pass |

Final numbers in the workspace: 30 suites, 292 unit tests; 31 tool tests; 378 test names; coverage `src/modules/*/domain` 93.9 %, `src/modules/*/application` 99.2 %.

## Open questions

- Eduard's prompt counts 13 use cases; `main` has 12 (`Register`, `SignIn`, `FindUsernames`, `ListLevels`, `CreateLevel`, `UpdateLevel`, `FindGame`, `FindLevelIdsOfGame`, `GetProgress`, `SyncProgress`, `GetGlobalLeaderboard`, `GetLevelLeaderboard`). All 12 have their port.

## Next step

Review and merge; then merge `main` into PR #43 and regenerate the model, and start task 2 (`PlayerProgress` aggregate).

## Log

- 2026-12-09 — Valentina (prompt, verbatim): "dale empecemos", answering the plan Eduard sent to the group, which assigns her the prompt `prompts/2026-12-09/V-api-tareas-1-y-2.md` of the team workspace. The parts of that prompt for this task, verbatim (Spanish original; the first paragraph only points to the audit and says not to copy its IDs):

  > ## Reglas comunes
  >
  > - Sigue `AGENTS.md`. Todo lo que entra al repositorio va en inglés y con Conventional Commits.
  > - Cada tarea en su propia rama desde `main` actualizado, con su propia tarea ODD (el siguiente número libre, contando `main` y los PR abiertos: el #41 de Ali pasa a 0017) y su entrada en `AI_USAGE.md`.
  > - **TDD visible:** donde el comportamiento cambia, primero un commit `test(...)` con la prueba en rojo y después el `fix`/`refactor`. Anota la fase roja en el log de la tarea ODD. En los renombres puros bastan las pruebas que ya existen, en verde.
  > - **Modelo y diagramas:** si tu #43 ya está en `main`, actualiza el modelo y regenera las imágenes en el mismo PR (`check-code.mjs` lo exige). Si todavía no está, al terminar cada tarea haz merge de `main` en el #43 (sin rebase) y regenera.
  > - Antes de cada push, todo en verde: los chequeos de `AGENTS.md` §9. Si en Windows `npm run test:e2e` falla con `spawn EINVAL`, es un error conocido de `test/support/pglite-database.ts` que corrige otra tarea. Fíate de la CI y no lo arregles aquí.
  > - Haz commit y push al cerrar cada paso. Al terminar, PR contra `main` y avisa en el grupo para la aprobación.
  >
  > ## Tarea 1: puertos de entrada y fronteras (rama `refactor/input-ports`)
  >
  > 1. **Un puerto de entrada por caso de uso (decisión del equipo, igual que la app).**
  >    - Para cada uno de los 13 casos de uso, crea la interfaz `I<Nombre>UseCase` en `application/ports/input/` de su módulo. Extiende `IUseCase<TInput, TOutput>` con sus tipos y **declara `execute` con sus tipos concretos**. Así la interfaz no queda vacía (ni para el lint ni en el diagrama, donde una caja vacía no se permite).
  >    - La clase conserva su nombre y pasa a `<Nombre>UseCase implements I<Nombre>UseCase`. Mira cómo lo hizo la app (decisión D-5) y usa la misma forma.
  >    - Los controladores, los adaptadores entre módulos y los Testing APIs dependen del puerto, nunca de la clase ni del `IUseCase<...>` genérico. Cada puerto tiene su token de inyección.
  >    - Los decoradores siguen envolviendo `IUseCase<TInput, TOutput>`. El objeto decorado cumple el puerto porque tiene el mismo `execute`.
  >    - Cambia **a propósito** la regla *Names say the role and the layer* de `AGENTS.md` §4, que hoy dice lo contrario ("the class that implements them is a service (`ProgressService`)"). Texto nuevo: "Input ports are interfaces named `I<Name>UseCase`, one per use case, each declaring `execute` with its input and output types; the class that implements one is `<Name>UseCase`, the naming the assignment itself uses (§3.5). Controllers and other modules depend on the input port, never on the class." Dilo en la descripción del PR.
  >    - Ajusta también `docs/diagrams/README.md` (la fila "Services that implement the use cases" pasa a "Use cases and their input ports") y cualquier texto de `docs/` que nombre el patrón viejo. Busca `Service` en `docs/` y en `AGENTS.md`.
  > 2. **La sesión la comprueba solo el aspecto.**
  >    - Los casos de uso de progreso repiten `if (!input.actor) throw new UnauthorizedError()` (`get-progress.use-case.ts`, `sync-progress.use-case.ts`), y eso ya lo garantizan el guard y el aspecto de autorización.
  >    - Crea un tipo de entrada con `actor` obligatorio (`AuthenticatedInput`), quita esas comprobaciones y deja que el aspecto de autorización sea el único que rechaza una llamada sin actor.
  >    - Prueba primero, en rojo: la llamada sin actor la rechaza el aspecto.
  > 3. **La frontera de cada módulo no expone la capa 4.**
  >    - `accounts/index.ts` y `levels/index.ts` reexportan el módulo de Nest, así que los adaptadores de capa 3 de `progress` dependen de la capa 4 de otros módulos.
  >    - Deja en `index.ts` solo los puertos de entrada, los tipos y el guard. El módulo de Nest se exporta desde `<módulo>/frameworks/index.ts` y solo lo importan `app.module.ts` y los `*.module.ts`.
  >    - Amplía la regla `adapters-do-not-import-frameworks` de `tool/architecture-rules.json` para que detecte también `shared/frameworks` y los `frameworks` de otro módulo. Comprueba que la regla nueva falla con el código viejo antes de arreglarlo.
  > 4. **Nada de atributos públicos que lea otra clase** (correcciones 1, 3 y 18 de los diagramas, que valen también para la api).
  >    - `LevelSchemaValidator` pasa de tener el atributo `gameId` a la operación `gameId(): GameId`.
  >    - `DomainError` expone `code()` y `details()`; `PaginatedResponse`, `data()` y `pagination()`.
  >    - Si una de esas clases se convierte a JSON tal cual, el adaptador arma el objeto plano con las consultas. La suite de contrato del #41 vigila que la respuesta no cambie.
  >    - Las constantes estáticas (`ProgressMode`, `PageRequest`, `ClockSkewTolerance`) se quedan; en el diagrama van subrayadas, como miembros de clase.
  > 5. **Sin código repetido en `accounts`:** `parseValueObject` (en `register` y `sign-in`) y `requireUsername` (en los dos rankings) pasan a un solo sitio.

- 2026-12-09 — Red (T1): three of the five new tests in `tool/test/check-architecture.test.mjs` fail (`# pass 15`, `# fail 3`): the adapter importing `shared/frameworks`, the adapter reaching `frameworks` through another module's entry, and a Nest module importing another module's `frameworks` entry.
- 2026-12-09 — Rule on the old code (T1): `node tool/check-architecture.mjs` reports 5 violations: `levels.controller.ts:17` and `progress.controller.ts:14` (`JwtAuthGuard` from `accounts`), `accounts-username-directory.adapter.ts:3`, `levels-game-catalog.adapter.ts:3` and `levels-level-catalog.adapter.ts:3`. After T2: OK.
- 2026-12-09 — Red (T4): `test/unit/shared/authorizing-use-case.decorator.spec.ts` fails to compile, `TS2305: Module '"../../src/shared/application/decorators"' has no exported member 'AuthenticatedInput'`.
- 2026-12-09 — Decision (Valentina, with the AI): the input types move into the port file, so the port is the module's boundary and the class imports from it. Output types declared only for one port move too; those built by a shared function stay next to it (see the last entry). `AuthorizedInput` (optional actor) is replaced by `AuthenticatedInput`; the logging metadata keeps `input.actor?.` because logging runs before authorization. `AuthenticatedRequest.user` is required: the guard sets it, and a route without the guard is caught by the aspect.
- 2026-12-09 — Decision: the code of each `DomainError` usage was found by removing the fields first (51 `TS2339` errors), so no `.code` was left as a function reference that still compiles.
- 2026-12-09 — Eduard's review of PR #43, group D, verbatim:

  > D. Contradictions tasks 1–2 do not cover yet: add them to their scope
  >
  > **D1. Public static constants.** This covers `ProgressMode.ENDLESS/LEVELS`, `PageRequest.DEFAULT_LIMIT…MIN_OFFSET` and `ClockSkewTolerance.DEFAULT`. The audit proposes keeping them, underlined. Notation decision 1 says every attribute is private, without exceptions, and it is the rule that prevails. This codebase already shows the way: `Role.player()` and `Role.admin()` are static query operations. Do the same (`ProgressMode.endless()`, `PageRequest.defaults()`, `ClockSkewTolerance.default()`) in task 1.
  >
  > **D2. `GridTopology`.** The interface has the attributes `name` and `rotationCount` (notation decision 18), and only object literals realize it. Add it to task 1: turn the attributes into query operations, and either realize the interface with one class per topology or make it a record type that is not drawn as a box.
  >
  > **D3. One name per concept.** `GameHasNoLevelsError` and `LevelNotFoundError` are declared in both `levels/domain` and `progress/domain` (AGENTS.md §4). The `levels::`/`progress::` qualification in the model shows the problem; it doesn't fix it. Add this to task 1 or 2.
  >
  > **D4. (Low.)** Underscore-prefixed fields (`_email`, `_value`, `_userId`) appear as attribute and role names, while other classes use `rawValue` or `xxxValue`. Pick one convention when task 1 touches these classes.

  And his prompt for correcting #43, decision 2, verbatim: "Constantes estáticas: decisión 1, todos los atributos privados, sin excepciones (las cambia el #44)." Done here: no public static constant (`ProgressMode.endless()`/`levels()`, `ClockSkewTolerance.default()`, the `PageRequest` bounds private behind `default()`); `GridTopology` with the operations `name()` and `rotationCount()`, realized by the class `HexTopology`; the two level errors declared once in `src/shared/domain/level-errors.ts`; no field name starting with `_`. Renames, with the existing tests green; the contract example of `LEVEL_NOT_FOUND` now shows the single issue text.
- 2026-12-09 — Valentina (prompt, verbatim), forwarding Eduard's message about his review of this PR (`changes requested` at `6db7487`, R1–R5):

  > @⁨Valentina Maza⁩ Revisé el #44 y salió muy bien, los 12 puertos están y la tarea 1 está completa. Te dejé 5 puntos chicos para poder aprobarlo:
  > - el chequeo de la regla nueva usa path.sep y en Windows no detecta nada (2 pruebas de tool/ fallan)
  > - las constantes de ProgressMode, PageRequest y ClockSkewTolerance siguen públicas
  > - los dos errores duplicados entre levels y progress
  > - ADR-0003 y el README dicen que index.ts es la única entrada; como no se edita un ADR aceptado, sería un ADR nuevo que lo enmiende
  > - una prueba redundante y el texto del ODD y AI_USAGE, que deben llevar el prompt copiado tal cual
  > Todo está en la revisión del PR con el cómo. Cuando lo subas lo reviso y lo apruebo, y seguimos con la 2.
- 2026-12-09 — R2 and R3 of that review were already done at `f7848a7` (the group D entry above). The `issue` text kept is `Unknown level identifier`, and `LevelNotFoundError` keeps `field` with the default `'levelId'`.
- 2026-12-09 — Red (R1): two new tests in `tool/test/check-architecture.test.mjs` set `path.sep` to a backslash before the script loads, which reproduces Windows on any system. Both fail as on Windows (`expected: 1`, `actual: 0`; `# pass 29`, `# fail 2`). After comparing paths without the native separator: 31 pass.
- 2026-12-09 — Decision (R4): the second module entry is recorded in a new ADR-0010 (amending the module-entry paragraph of ADR-0003), not by editing ADR-0003, because ADR-0001 forbids editing an Accepted decision. The approvals of this PR accept it. `README.md` and `AGENTS.md` §3 cite it; `README.md` names `AuthenticatedInput`; `AGENTS.md` §5 says "use cases" where it said "use cases and services".
- 2026-12-09 — Decision (R5): the test `should_reject_with_unauthorized_when_authenticated_input_arrives_without_actor` is deleted with `AuthenticatedCommand` and `whenExecutedWithoutActor` of its Testing API: at runtime it repeated `should_reject_with_unauthorized_when_actor_is_missing`. The two progress tests that run the aspect with the use case stay. The prompts of this log are now verbatim.
- 2026-12-09 — Decision (review note on output types): the output types of six ports stay in `use-cases/*-output.ts` for now. Those files also hold the functions that build the output, and PR #45 (task 2) changes the progress ones, so moving them here would make #45 conflict. They move in a follow-up after #45 is merged.
- 2026-12-09 — Eduard approved at `da80f93` (R1–R5 resolved, 31 tool tests pass on Windows) and agreed to accept ADR-0010. Decision: ADR-0010 is `Accepted` in this PR, before the merge, because ADR-0001 counts only an Accepted ADR as a requirement and the architecture rule already enforces it. `README.md` lists it with the Accepted ADRs. Ali's agreement is recorded in the PR. Nits of the same review: the S2 evidence names the remaining test, a stale comment of the Testing API is gone, and `AGENTS.md` §5 no longer mentions services.
