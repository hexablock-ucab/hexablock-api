# 0023 — Levels: one schema, one rule

- **Status:** In review
- **Owner:** Eduard Velasco
- **Branch / PR:** `refactor/levels-single-schema`
- **Requirements:** FR-23, C-05, C-08, C-31, NFR-02
- **ADRs:** ADR-0002, ADR-0004, ADR-0009
- **Audit findings:** API-08, API-11, API-12, API-13 (Prisma error policy only), `hexablock-workspace/docs/auditoria/2026-12-09-auditoria-api.md` §8, task 3

## Objective

The level format lives in `docs/schemas/level.schema.json` only, the uniqueness of a Hexa Sort seed is decided in one place and backed by the database, the seed builds the ADMIN through the domain, and the Prisma error policy exists once.

## Problem

- The format of a level lived in three places: the JSON Schema, `tool/check-levels.mjs` and hand-written parsing in `LevelDocument` and the validators. `docs/domain-model.md` said the document "was already validated against `level.schema.json` at the boundary", which was false (API-11).
- The seed-uniqueness rule was copied in `CreateLevelUseCase` and `UpdateLevelUseCase`, and the database did not enforce it, so two concurrent creations with the same seed both passed (API-08).
- `prisma/seed.ts` repeated the rules of `Email`, `Username` and `PlainPassword` and did not use `UserAccount.createAdmin` (API-12).
- The transient-error policy of Prisma was copied in `levels.module.ts` and `progress.module.ts` (API-13).

## Scope

- In scope: `src/modules/levels`, `src/modules/progress/frameworks` (only the policy import), `src/shared` (the policy), `prisma/`, `tool/check-levels.mjs`, their tests and Testing APIs, `docs/domain-model.md`, `docs/diagrams/class-model.json` and the generated diagrams.
- Out of scope: aspects and authentication (task 4), README (task 6).

## Specs

- **S1** (FR-23, API-11): `POST /levels` and `PUT /levels/{levelId}` validate the body against `level.schema.json` in layer 3 (Ajv 2020 with `ajv-formats`) and answer `400` with `LevelValidationError` whose details carry `field` (with the index, `board.shape.cells[3]`) and `issue`.
- **S2** (API-11): the domain validators check only L1–L2, F1–F5, S1–S2; the shape, ranges, enums, unknown properties and duplicate coordinates are rules of the schema, each covered by a test of the schema adapter.
- **S3** (API-11): `tool/check-levels.mjs` loads the same schema and runs the domain validators; it holds no level rule of its own.
- **S4** (API-08): two levels of one variant cannot share a unique payload key. The validator computes the key, the aggregate carries it, the column `levels.unique_payload_key` with a partial unique index `(game_id, unique_payload_key)` enforces it, and the repository turns the violation into `LevelValidationError`. Two simultaneous creations with the same seed: one succeeds, one is rejected.
- **S5** (API-08): the migration is new, backfills the Hexa Sort rows and has a documented revert (`down.sql`), tested.
- **S6** (API-12): the seed builds the ADMIN with `UserAccount.createAdmin` and the project's password hasher; running it twice creates one account and keeps its password hash.
- **S7** (API-12): `Role.canChangeLevels()` is removed or used, as `docs/domain-model.md` decides.
- **S8** (API-13): `isTransientDatabaseError` and `translateDatabaseError` in `src/shared/interface-adapters/database/prisma-error-policy.ts` replace both copies, with their own test.
- **S9** (C-11): `class-model.json` and the diagrams match the code.

## Allowed edit surfaces

- `src/modules/levels/`, `src/shared/`, `src/modules/progress/frameworks/`, `src/modules/accounts/domain/` (S7 only), `prisma/`, `tool/check-levels.mjs`, `test/`, `docs/domain-model.md`, `docs/diagrams/`, `package.json`, `package-lock.json`, `AI_USAGE.md`, this file

## Tasks

- [x] **T1** (S1, S2) Red, then green: the schema adapter, the slimmer domain.
- [x] **T2** (S3) `tool/check-levels.mjs` on the same schema and validators.
- [x] **T3** (S4, S5) Red, then green: the unique key, the migration, the concurrency test.
- [x] **T4** (S6, S7) Red, then green: the seed on `createAdmin`, idempotency test.
- [x] **T5** (S8) Red, then green: the Prisma error policy.
- [x] **T6** (S9) Class model, domain model, `AI_USAGE.md`.

## Verification

```bash
npm run lint
npm run format:check
npm run build
npm test
npm run test:e2e
node tool/check-architecture.mjs
node tool/check-test-names.mjs
node tool/check-levels.mjs
node tool/class-model/generate.mjs --check && node tool/class-model/check-code.mjs
```

## Evidence

| Spec | Red commit | Green commit | Evidence |
|---|---|---|---|
| S1, S2 | `test(adapters): level body is validated against level.schema.json (red)`: 25 of 28 failed, the stub accepted everything | `refactor(adapters): validate level bodies against level.schema.json` | `test/unit/levels/level-document-schema.spec.ts` (28 tests, one per rule moved); `test/e2e/levels.e2e-spec.ts` 25 of 25 |
| S3 | none (tool refactor) | `refactor(levels): run check-levels on the same schema and validators as the API` | `node tool/check-levels.mjs`: 27 files valid, 10 invalid fixtures rejected |
| S4, S5 | `test(levels): unique payload key is stored and enforced by the database (red)`: 7 of 7 failed; the concurrent test created both levels (201, 201) | `feat(levels): enforce the unique payload key with a partial unique index` | `test/e2e/levels-unique-key.e2e-spec.ts` (7 tests, including the race, the revert with `down.sql` and the backfill) |
| S6, S7 | `test(domain): the seed admin follows the account rules (red)`: 2 of 3 failed; the idempotency test already passed (characterization) | `refactor(domain): build the seed admin with UserAccount.createAdmin` | `test/e2e/database-prisma.e2e-spec.ts` (8 tests); `Role.canChangeLevels` removed, decision in `docs/domain-model.md` §2.2 |
| S8 | `test(adapters): one Prisma error policy for transient failures (red)`: 3 of 5 failed | `refactor(adapters): share one Prisma error policy between modules` | `test/unit/shared/prisma-error-policy.spec.ts` |
| S9 | none | `docs(docs): update the class model and diagrams ...` | `generate.mjs --check` and `check-code.mjs` pass; the zone of the new classes looked at |

Decisions of this task (mine, to be confirmed by Eduard in the PR):

- Order of the checks (decided by Eduard, 2026-12-11): authentication `401`, then authorization `403`, then the schema `400`. A PLAYER who sends a broken body gets `403` and sees no validation detail. First attempt: a Nest pipe, which runs before the authorization aspect (red tests `PLAYER` + broken body). Chosen form: the use cases call the output port `LevelDocumentChecker` (implemented by `LevelDocumentSchema`, layer 3) as their first step, so the check runs inside the flow after the aspect, the authorization stays in the aspect and nothing is evaluated twice. A role guard on the controller was rejected: it would repeat the `ADMIN` rule that the module wiring already gives the aspect. The cost is one more constructor parameter in two use cases, faked in unit tests.
- `gameId` stays closed in `level.schema.json` (Eduard's decision, 2026-12-11): the assignment asks for one schema with a section per `gameId`, so a new level-based variant adds its branch to the schema and its validator, and nothing else. Recorded in `docs/level-format.md`.
- `Role.canChangeLevels()` is deleted rather than used: the authorization aspect (task 4's surface) works from `allowedRoles` per use case.
- `prisma/migrations/.../down.sql` is the documented revert; Prisma has no down migrations.

## Log

- 2026-12-11 — Eduard Velasco (prompt, via the coordinating session): "Lee y ejecuta completo, en este orden, estos dos archivos: 1) prompts/2026-12-11/3-api-niveles-un-esquema-una-regla.md 2) prompts/2026-12-11/00-comun-api.md" (task 3 of the audit plan, §8).
- 2026-12-11 — Eduard (via the coordinating session): authorization before the schema check (401, 403, 400); `gameId` stays closed in the schema; `canChangeLevels` deletion agreed; my `pglite-database.ts` fix is the one that stays. Red commit `test(levels): authorization runs before the schema check (red)` (2 of 5 failed: PLAYER + broken body answered 400), then `fix(levels): authorize before checking the schema, through an output port`.
- 2026-12-11 — Claude Code (Sonnet 5.5): four points done in order with a red and a green commit each; pull request opened, not merged.
