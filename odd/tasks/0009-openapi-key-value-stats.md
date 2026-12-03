# 0009 — Generic key-value result statistics (P-1) across OpenAPI, domain model and ER diagram

- **Status:** Verifying
- **Owner:** Ali Dahouk
- **Branch / PR:** `docs/openapi-key-value-stats` · aligned with decision P-1 in `hexablock-app` (`docs/domain-model.md`)
- **Requirements:** C-22, C-32, C-33, FR-12, FR-13, FR-21, FR-22, FR-25, NFR-01, NFR-02
- **ADRs:** 0002, 0003, 0004, 0008, 0009

## Objective

Apply decision **P-1** (generic key → integer `stats` maps for game and level results) consistently across the OpenAPI 3.1 contract (`docs/openapi.yaml`), the domain and PostgreSQL relational model (`docs/domain-model.md`), and the PlantUML ER diagram (`docs/diagrams/er-diagram.puml`), so the backend stores, merges, and ranks variant metrics generically without coupling schemas, domain classes, or tables to fixed per-variant stat columns.

## Problem

Previously, `docs/openapi.yaml`, `docs/domain-model.md`, and `docs/diagrams/er-diagram.puml` hard-coded variant-specific metric fields (`highScore`/`highScoreAt`, `stars`, `moves`, `seconds`/`elapsed_seconds`, `score`, `totalStars`, `totalMoves`, `totalSeconds`) in progress payloads, leaderboard entries, domain value objects (`HighScoreRecord`, `Score`, `StarCount`, `MoveCount`, `ElapsedTime`, `LevelResultRules`), and PostgreSQL columns (`game_progress`, `level_progress`). This diverged from decision P-1 in `hexablock-app` (`GameResult` carrying `stats: Map<String, int>` + `achievedAt`) and meant adding a fifth variant with a new result statistic would require API contract changes, new domain classes, and schema migrations (contradicting C-22 and NFR-01).

## Scope

- In scope:
  - `docs/openapi.yaml`: introduce reusable `StatsMap` (`type: object`, `additionalProperties: { type: integer, minimum: 0 }`, `minProperties: 1`); unify timestamp naming on `achievedAt` (documented clearly for endless, per-level, and global aggregated leaderboards); update `LevelProgressItem` (keeping `levelId`), `EndlessGameProgress`, `LevelBasedGameProgress`, `SyncProgressRequest`, `EndlessLeaderboardEntry`, `LevelBasedGlobalLeaderboardEntry` (keeping structural `levelsCompleted` + generic aggregated `stats`), and `LevelLeaderboardEntry`; update operation descriptions (`getProgress`, `syncProgress` with `PlayerProgress.mergeWith`, `getGlobalLeaderboard`, `getLevelLeaderboard`) and examples for all four variants (`hexa-lines`, `hexa-merge`, `hexa-fit`, `hexa-sort`).
  - `docs/domain-model.md`: replace `LevelResultRules` with `VariantStatsConfig` (`shared`), replace `HighScoreRecord` + variant-coupled stat VOs with `ResultStats` and `GameResult` (`progress`), update `PlayerProgress`, `LevelResult`, leaderboard read models, `Game` (`statsConfig`), `LevelSchemaValidator`, glossary, §4 relational model (`games.stats_config`, `game_progress` and `level_progress` storing `stats` `JSONB` + `achieved_at` + `updated_at`), §4.3 SQL queries, and §4.4 expression indexes.
  - `docs/diagrams/er-diagram.puml`: synchronize `games`, `game_progress`, `level_progress`, notes, and relationship labels with §4 of `docs/domain-model.md`.
  - `odd/tasks/0009-openapi-key-value-stats.md` (this file) and `AI_USAGE.md` (append-only entry).
- Out of scope:
  - Re-exporting `docs/diagrams/er-diagram.png` (PlantUML binary / Kroki export left as follow-up).
  - Updating `docs/adr/0008-offline-sync.md` prose or scaffolding NestJS/Prisma code (handled in subsequent tasks).

## Specs

- **S1** (C-22, FR-21, FR-22, FR-25): `docs/openapi.yaml` models progress and leaderboard metrics through generic `StatsMap` (`stats`) paired with `achievedAt`, keeps `levelId` on `LevelProgressItem` and `levelsCompleted` on `LevelBasedGlobalLeaderboardEntry` (preserving unambiguous `oneOf` discrimination on `GlobalLeaderboardEntry`), documents variant-configured `RANK-1`/`RANK-2`/`RANK-3` ordering and `PlayerProgress.mergeWith`, includes valid examples for `hexa-lines`, `hexa-merge`, `hexa-fit`, and `hexa-sort`, and passes `npm run check:openapi` (`redocly lint docs/openapi.yaml`) with 0 errors and 0 warnings.
- **S2** (C-22, C-32, C-33, NFR-01, NFR-02): `docs/domain-model.md` §1–§3 replaces variant-coupled result fields/VOs (`HighScoreRecord`, `Score`, `StarCount`, `MoveCount`, `ElapsedTime`, `LevelResultRules`) with `VariantStatsConfig`, `ResultStats`, `GameResult`, and generic `LevelResult`, keeping tactical DDD without strategic DDD (ADR-0009) and zero `gameId` conditionals in `progress`.
- **S3** (C-22, NFR-01, NFR-02, FR-21, FR-22): `docs/domain-model.md` §4 persists `stats` (`JSONB NOT NULL`), `achieved_at` (`TIMESTAMPTZ(3) NOT NULL`), and `updated_at` (`TIMESTAMPTZ(3) NOT NULL`) in `game_progress` and `level_progress`, stores per-variant stat validation and `RANK-1`..`RANK-3` ordering in `games.stats_config` (`JSONB NOT NULL`), and defines injection-safe JSONB leaderboard SQL and expression indexes.
- **S4**: `docs/diagrams/er-diagram.puml` matches `docs/domain-model.md` §4 for `games`, `game_progress`, `level_progress`, notes, and cardinalities.
- **S5**: `AI_USAGE.md` appends a new row at the bottom of the usage log table and its detailed entry without reformatting or modifying any earlier table row; all repository checks pass.

## Allowed edit surfaces

- `docs/openapi.yaml`
- `docs/domain-model.md`
- `docs/diagrams/er-diagram.puml`
- `odd/tasks/0009-openapi-key-value-stats.md` (new)
- `AI_USAGE.md`

## Tasks

- [x] **T1** (S1) Update `docs/openapi.yaml` schemas, descriptions, and examples for generic key-value `stats` (P-1).
- [x] **T2** (S2, S3) Update `docs/domain-model.md` (`shared`, `progress`, `levels`, glossary, §4 tables, SQL queries, indexes, §5 table).
- [x] **T3** (S4) Synchronize `docs/diagrams/er-diagram.puml` with §4 of `docs/domain-model.md`.
- [x] **T4** (S5) Create `odd/tasks/0009-openapi-key-value-stats.md` and append the `AI_USAGE.md` entry.
- [x] **T5** (S1, S5) Run `npm run check:openapi`, `node tool/check-architecture.mjs`, `node tool/check-test-names.mjs`, and `node tool/check-levels.mjs`.

## Verification

This task updates contractual and design documents only; there is no `src/` yet.

```bash
npm run check:openapi
node tool/check-architecture.mjs
node tool/check-test-names.mjs
node tool/check-levels.mjs
```

| Spec | Evidence | Verdict |
|---|---|---|
| S1 | `npm run check:openapi` (`docs/openapi.yaml` valid, 0 errors, 0 warnings); stale-term grep clean | Pass |
| S2 | `docs/domain-model.md` §1–§3 (`VariantStatsConfig`, `ResultStats`, `GameResult`, `LevelResult`, glossary) | Pass (review) |
| S3 | `docs/domain-model.md` §4 (`games.stats_config`, `game_progress`/`level_progress` JSONB + timestamps, SQL & expression indexes) | Pass (review) |
| S4 | `docs/diagrams/er-diagram.puml` synced with `docs/domain-model.md` §4 | Pass (review) |
| S5 | `AI_USAGE.md` row appended without reformatting prior rows; `tool/check-*.mjs` all pass | Pass |

## Open questions

- Re-export `docs/diagrams/er-diagram.png` from the updated `docs/diagrams/er-diagram.puml` before merging the PR.
- Follow-up alignment of `docs/adr/0008-offline-sync.md` prose (`highScore`/`highScoreAt` → `stats`/`achievedAt`) once P-1 is approved in review.

## Next step

Team review on `docs/openapi-key-value-stats`, re-export `docs/diagrams/er-diagram.png`, and pair with client consumer contract tests once NestJS scaffolding (task 0001) begins.

## Log

Append-only. User prompts verbatim, decisions with who decided, delegations, verdicts, commits and PRs.

- 2026-12-03 — Ali Dahouk (prompt): "Trabaja en el repositorio `hexablock-api` (ya estás en la rama `docs/openapi-key-value-stats` creada desde `main`). Tu objetivo es aplicar el cambio **P-1** (resultados y estadísticas genéricas clave → valor) en la documentación contractual, el modelo de dominio y el diagrama ER, dejando todo consistente para que el backend almacene e intercambie estadísticas como pares clave → valor (`stats`) sin interpretar claves específicas de cada variante en la API. [...]" (full task brief specifying P-1 alignment with `hexablock-app`, edits to `docs/openapi.yaml`, `docs/domain-model.md`, `docs/diagrams/er-diagram.puml`, `odd/tasks/0009-openapi-key-value-stats.md`, `AI_USAGE.md`, mandatory verification checks, and no git commit/push).
- 2026-12-03 — Design decisions applied:
  - Kept `levelId` on `LevelProgressItem` (matching `level_progress` PK, `LEVEL_NOT_FOUND` errors, and `hexablock-app` `ProgressRecord`; `levelNumber` is not a field of `LevelProgressItem`).
  - Unified the result timestamp name to `achievedAt` across `EndlessGameProgress`, `LevelProgressItem`, `SyncProgressRequest`, and all leaderboard entries, documenting its exact semantics per schema (and storing `achieved_at` + server persistence metadata `updated_at` in `game_progress` and `level_progress`).
  - Kept `levelsCompleted` as a structural field on `LevelBasedGlobalLeaderboardEntry` alongside aggregated `stats: StatsMap`, keeping `GlobalLeaderboardEntry`'s `oneOf` discriminator unambiguous between `ENDLESS` and `LEVELS` entries.
  - Moved per-variant stat validation and `RANK-1`/`RANK-3` ordering into seeded `games.stats_config` (`VariantStatsConfig`), removing `LevelResultRules` from `LevelSchemaValidator` so both `ENDLESS` and `LEVELS` variants share one configuration mechanism with zero `gameId` conditionals in `progress`.
  - Updated `syncProgress` description from `ProgressMerger` to `PlayerProgress.mergeWith` to match `docs/domain-model.md` and ADR-0008.
- 2026-12-03 — Verification: `npm run check:openapi`, `node tool/check-architecture.mjs`, `node tool/check-test-names.mjs`, and `node tool/check-levels.mjs` all passed cleanly.
