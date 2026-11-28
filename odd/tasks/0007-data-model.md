# 0007 — Domain model, PostgreSQL data model and ER diagram (D4)

- **Status:** Verifying
- **Owner:** Ali Dahouk
- **Branch / PR:** `docs/data-model` · PR pending
- **Requirements:** C-05, C-11, C-22, C-29, C-31, C-32, C-33, FR-20, FR-21, FR-22, FR-23, FR-25, NFR-02, NFR-03, NFR-06
- **ADRs:** 0002, 0003, 0004, 0006; 0008 (_Proposed_, branch `docs/offline-sync-adr`) and the contract `docs/openapi.yaml` (branch `docs/openapi-contract`) read as references, not merged

## Objective

`docs/domain-model.md` lists every domain class of the API by module, with its role and a glossary, and fixes the PostgreSQL tables, constraints and indexes; `docs/diagrams/er-diagram.puml` draws the tables, so the scaffolding (task 0001) and the use cases start without guessing.

## Problem

The team's architecture document proposes table names and indexes but leaves them to be fixed in D4. `AGENTS.md` (§4, _Domain model_) asks for `docs/domain-model.md`, which does not exist yet. Without it, each module would invent its own names, the leaderboards could end up storing totals that drift from the progress, and nobody knows which index serves which ranking order.

## Scope

- In scope: the domain classes of `shared`, `accounts`, `progress` and `levels` with their roles (no DDD building blocks); the glossary; the tables, columns, constraints and indexes; how the leaderboards are computed without duplicated data; how the modules ask each other for data; the ER diagram source; the row of the ER diagram in `docs/diagrams/README.md`; the `AI_USAGE.md` entry.
- Out of scope: code, the Prisma schema and migrations (task 0001 and the module tasks); the class diagram and the layers diagram (C-11a, C-11b); changes to the contract or to ADR-0008; the PNG export of the ER diagram (pending, see _Open questions_).
- Out of scope: code, the Prisma schema and migrations (task 0001 and the module tasks); the class diagram and the layers diagram (C-11a, C-11b); changes to the contract or to ADR-0008.

## Specs

- **S1** (C-05, C-29, NFR-03): `docs/domain-model.md` groups the domain classes by `shared`, `accounts`, `progress` and `levels`. Each class has exactly one role from `AGENTS.md` §4: _Value object_, _Class with identity_, _Strategy_ or _Domain class_ (a stateless rule object such as `ProgressMerger`). The words "aggregate", "domain service" and "domain event" appear only in the sentence that says they are not used.
- **S2** (C-32): every value object is immutable, validates itself when created and compares by value with `equals`; every class with identity compares by its identity value object, has no setter and is rebuilt by a static `restore(...)`. Every primitive that stays primitive is listed with its justification.
- **S3** (FR-21, C-33): the merge rule is in `ProgressMerger` (domain of `progress`) and is commutative and idempotent: the highest `highScore`, earlier `highScoreAt` on a tie; the union of completed levels; the best `LevelResult` per level by RANK-1 (`stars` DESC, `moves` ASC, `seconds` ASC, `achievedAt` ASC, then `score` DESC so two results that differ only in the informative score still merge the same way in both orders).
- **S4** (C-22, C-29): no table, class or column is specific to one `gameId`. The metrics a level result requires (`elapsedTime` required in Hexa Fit, `score` optional in Hexa Sort) come from the level-schema validator registered for the `gameId` (`LevelResultRules`), never from an `if` on the `gameId` outside `src/modules/levels/domain`.
- **S5** (FR-22): no table stores leaderboard totals. RANK-1 (endless) reads `game_progress`; RANK-1 per level and RANK-2 read `level_progress`; RANK-3 aggregates `level_progress` per user over the levels of the `gameId`.
- **S6** (FR-22, FR-14): each ranking order (RANK-1 endless, RANK-1 per level, RANK-3) and the incremental level query (`updatedAt >= updatedAfter`, with and without `gameId`) names the index that serves it, or says why no index can serve it.
- **S7** (FR-23, ADR-0004): `levels` stores the whole level document in a `definition JSONB` column and copies `level_id`, `game_id`, `number` and `version` into indexed columns; `updated_at` is set by the API from its `Clock` port and is not part of the document.
- **S8** (C-29, ADR-0003): each table has one owner module; a repository uses only the tables of its module. The leaderboard gets usernames from `accounts` and the level ids of a `gameId` from `levels` through their `index.ts`, never with a SQL join to a table of another module.
- **S9** (NFR-06): `users` stores only an Argon2id hash (`password_hash`), `role` is limited to `PLAYER` and `ADMIN` by a `CHECK`, `email` is unique and stored lower-case, `username` is unique case-insensitively.
- **S10** (C-11, `docs/diagrams/README.md`): `docs/diagrams/er-diagram.puml` draws the five tables with their columns, types, PK, FK and unique keys, the owner module of each table and the cardinality of each relationship; everything is in English.
- **S11** (C-10): `AI_USAGE.md` has an entry for this task that cites the team's architecture document as reviewed on 2026-11-24.

## Allowed edit surfaces

- `docs/domain-model.md` (new)
- `docs/diagrams/er-diagram.puml` (new), `docs/diagrams/README.md` (the table of diagrams only)
- `docs/diagrams/er-diagram.puml` (new), `docs/diagrams/er-diagram.png` (new), `docs/diagrams/README.md` (the table of diagrams only)
- `odd/tasks/0007-data-model.md` (this file)
- `AI_USAGE.md`

## Tasks

- [x] **T1** (S1, S2) Domain classes per module, with roles, operations and the list of value objects.
- [x] **T2** (S3, S4) Merge rule and result rules per `gameId`.
- [x] **T3** (S5–S9) Tables, constraints, indexes, query plan of each leaderboard and module ownership.
- [x] **T4** (S10) ER diagram source and its row in `docs/diagrams/README.md`.
- [x] **T5** (S11) `AI_USAGE.md` entry.
- [ ] **T6** Export `docs/diagrams/er-diagram.png` at 2x (needs PlantUML).
- [x] **T6** (S10) Export `docs/diagrams/er-diagram.png` at 2x (`skinparam dpi 192`) and inspect it visually.

## Verification

This task changes documents only; there is no `src/` yet, so lint, build and unit tests do not apply. Commands run:

```bash
node tool/check-architecture.mjs
node tool/check-test-names.mjs
node tool/check-coverage.mjs
node tool/check-levels.mjs
node --test "tool/test/*.test.mjs"
```

| Spec | Evidence                                                                                            | Verdict                    |
| ---- | --------------------------------------------------------------------------------------------------- | -------------------------- |
| S1   | `docs/domain-model.md` §2, role column of every table                                               | Pass (review)              |
| S2   | `docs/domain-model.md` §1 and §2.5                                                                  | Pass (review)              |
| S3   | `docs/domain-model.md` §2.3 (`ProgressMerger`)                                                      | Pass (review)              |
| S4   | `docs/domain-model.md` §2.1 and §2.4 (`LevelResultRules`, `resultRules()`)                          | Pass (review)              |
| S5   | `docs/domain-model.md` §4.3                                                                         | Pass (review)              |
| S6   | `docs/domain-model.md` §4.4                                                                         | Pass (review)              |
| S7   | `docs/domain-model.md` §4.2 (`levels`)                                                              | Pass (review)              |
| S8   | `docs/domain-model.md` §4.1 and §4.3                                                                | Pass (review)              |
| S9   | `docs/domain-model.md` §4.2 (`users`)                                                               | Pass (review)              |
| S10  | `docs/diagrams/er-diagram.puml`                                                                     | Pass (review); PNG pending |
| S10  | `docs/diagrams/er-diagram.puml` and `docs/diagrams/er-diagram.png` (2x, 192 DPI, visually verified) | Pass                       |
| S11  | `AI_USAGE.md`, entry of 2026-11-28                                                                  | Pass                       |

## Open questions

- PNG export of the ER diagram (T6): PlantUML is not installed in the environment that wrote this task; export it with the PlantUML extension or `plantuml -tpng -Sdpi=192` before the PR is merged.
- ADR-0008 is still _Proposed_: if the team changes the merge or timestamp rules when accepting it, §2.3 and §2.4 of `docs/domain-model.md` change in the same PR.

## Next step

Open the PR of `docs/data-model` and ask the other two members to review `docs/domain-model.md` (§2 and §4) and `docs/diagrams/er-diagram.png`.

## Log

Append-only. User prompts verbatim, decisions with who decided, delegations, verdicts, commits and PRs.

- 2026-11-28 18:50 — Ali Dahouk (prompt): "Vamos a trabajar en el repositorio `hexablock-api` sobre la rama `docs/data-model`. Tarea: D4 — Modelo de dominio, modelo de datos de PostgreSQL y diagrama ER (`docs/domain-model.md` y `docs/diagrams/`). […] Primero preséntame un plan breve con los archivos a crear/editar y la estructura de tablas/entidades, y espera mi aprobación antes de editar."
- 2026-11-28 18:55 — Agent: plan presented; three decisions asked (usernames and level ids through `index.ts`; where the result metrics per `gameId` live; PNG export).
- 2026-11-28 18:57 — Ali Dahouk (prompt): "1-apruebo 2-a 3-ya instale una extension de plantUML en antigravity pero si no lo puedes usar entregame solo el .puml y deja el png pendiente. Realiza el D4"
- 2026-11-28 — Decisions (Ali Dahouk): the leaderboard asks `accounts` for usernames and `levels` for the level ids of a `gameId` through their `index.ts` (no cross-module join); the result metrics per `gameId` are exposed by the level-schema validator (`LevelResultRules`), no new column in `games`; the PNG stays pending because the agent cannot run the editor extension.
- 2026-11-28 19:12 — Ali Dahouk (prompt): "termina las tareas pendientes" / "termina las tareas pendientes de D4"
- 2026-11-28 19:15 — Agent: verified `docs/openapi.yaml` (`origin/docs/openapi-contract`) leaderboard examples match S3 (`score` is display-only in `hexa-sort` leaderboards); exported `docs/diagrams/er-diagram.png` at 2x (`skinparam dpi 192`) via Kroki PlantUML; visually inspected the PNG and refined legend mark (`•`) and layout (`linetype polyline`, `nodesep`/`ranksep`) so no label overlaps; embedded the PNG in `docs/domain-model.md` §5 and closed T6.
