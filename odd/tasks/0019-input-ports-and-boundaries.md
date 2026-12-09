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
- `AGENTS.md` (§3 module entry, §4 naming rule and role table), `docs/domain-model.md`, `docs/diagrams/README.md`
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
| S1 | 12 ports in `application/ports/input/`; `grep IUseCase<` finds it only in `shared/application` and the ports; build and 293 unit tests pass | Pass |
| S2 | `should_reject_with_unauthorized_when_authenticated_input_arrives_without_actor`; `should_be_rejected_by_the_authorization_aspect_when_actor_is_missing` (get and sync progress) also assert the use case was not reached | Pass |
| S3 | Five new `check-architecture` tests (29 tool tests pass); the rule reports 5 violations on `main` and none after T2 | Pass |
| S4 | Build, lint and the unit tests of the filter and the interceptor pass; the e2e and contract suites in CI check the bodies | Pass in the workspace; e2e in CI |
| S5 | `parse-value-object.ts` and `require-username.ts`; the account and leaderboard tests pass | Pass |
| S6 | `grep 'public static readonly'` and `grep 'private readonly _'` find nothing in `src/`; build and 293 tests pass; `npm run check:openapi` passes with the corrected example | Pass |

Final numbers in the workspace: 30 suites, 293 unit tests; 29 tool tests; 379 test names; coverage `src/modules/*/domain` 93.9 %, `src/modules/*/application` 99.2 %.

## Open questions

- Eduard's prompt counts 13 use cases; `main` has 12 (`Register`, `SignIn`, `FindUsernames`, `ListLevels`, `CreateLevel`, `UpdateLevel`, `FindGame`, `FindLevelIdsOfGame`, `GetProgress`, `SyncProgress`, `GetGlobalLeaderboard`, `GetLevelLeaderboard`). All 12 have their port.

## Next step

Review and merge; then merge `main` into PR #43 and regenerate the model, and start task 2 (`PlayerProgress` aggregate).

## Log

- 2026-12-09 — Valentina (prompt, original in Spanish): Eduard's prompt `V-api-tareas-1-y-2.md`, task 1: one input port per use case as in the app (D-5) and `AGENTS.md` §4 changed on purpose; the session checked only by the aspect with `AuthenticatedInput`; the module `index.ts` without layer 4 and the `adapters-do-not-import-frameworks` rule extended, shown failing on the old code first; queries instead of public attributes; `parseValueObject` and `requireUsername` in one place. Visible TDD: a red `test(...)` commit before each behaviour change.
- 2026-12-09 — Red (T1): three of the five new tests in `tool/test/check-architecture.test.mjs` fail (`# pass 15`, `# fail 3`): the adapter importing `shared/frameworks`, the adapter reaching `frameworks` through another module's entry, and a Nest module importing another module's `frameworks` entry.
- 2026-12-09 — Rule on the old code (T1): `node tool/check-architecture.mjs` reports 5 violations: `levels.controller.ts:17` and `progress.controller.ts:14` (`JwtAuthGuard` from `accounts`), `accounts-username-directory.adapter.ts:3`, `levels-game-catalog.adapter.ts:3` and `levels-level-catalog.adapter.ts:3`. After T2: OK.
- 2026-12-09 — Red (T4): `test/unit/shared/authorizing-use-case.decorator.spec.ts` fails to compile, `TS2305: Module '"../../src/shared/application/decorators"' has no exported member 'AuthenticatedInput'`.
- 2026-12-09 — Decision (Valentina, with the AI): the input and output types move into the port file, so the port is the module's boundary and the class imports from it. `AuthorizedInput` (optional actor) is replaced by `AuthenticatedInput`; the logging metadata keeps `input.actor?.` because logging runs before authorization. `AuthenticatedRequest.user` is required: the guard sets it, and a route without the guard is caught by the aspect.
- 2026-12-09 — Decision: the code of each `DomainError` usage was found by removing the fields first (51 `TS2339` errors), so no `.code` was left as a function reference that still compiles.
- 2026-12-09 — Eduard's review of PR #43 (group D) and his prompt for it: the public static constants follow decision 1 (every attribute private, no exceptions) and change in this PR; `GridTopology` gets operations and a class; the two errors declared in `levels` and `progress` become one; one convention for field names. Renames with the existing tests green; the contract example of `LEVEL_NOT_FOUND` now shows the single issue text.
