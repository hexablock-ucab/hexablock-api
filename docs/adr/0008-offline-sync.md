# ADR-0008: Offline play, server-side progress merge, and incremental level sync

- **Status:** Accepted
- **Date:** 2026-12-11 (proposed 2026-11-28)
- **Proposed by:** Ali Dahouk, Eduard Velasco
- **Deciders:** Eduard Velasco, Ali Dahouk, Valentina Maza
- **Requirements:** C-05, C-22, C-24, C-26, FR-04, FR-11, FR-12, FR-14, FR-15, FR-20, FR-21, FR-22, FR-23, FR-25, NFR-02, NFR-03, NFR-05, NFR-06

## Context

HexaBlock Suite is an offline-first mobile suite: every variant must remain fully playable without a network connection and without an account (FR-11, FR-15), using levels bundled inside the app (FR-04). When a player signs in or reconnects, the client must synchronize offline progress across all variants with one generic contract (FR-12, FR-21, ADR-0004) and download new or updated level definitions without requiring an app update (FR-14, FR-23).

Offline play introduces four concrete design problems that both repositories must resolve consistently:

1. **Conflict resolution across sessions and devices:** a player can complete levels or beat high scores offline on one device while older or newer progress already exists on the server. Replacing one side with the other would lose progress.
2. **Timestamps recorded offline:** tie-breaking rules (`RANK-1`, `RANK-3`) depend on when a result was achieved, which may be hours or days before the request reaches the API, yet the API must defend against fabricated future dates.
3. **Incremental level delivery:** clients need only levels created or updated since their last sync, without suffering from client clock skew or breaking progression when new levels arrive.
4. **Session lifecycle without data loss:** guests must be able to register or sign in later and keep their local progress, and an expired JWT (`401`) must never wipe local records.

This ADR defines the backend contract and domain rules for offline synchronization, paired with `hexablock-app` ADR-0009 (client-side storage, triggers, and fault isolation) and aligned with the OpenAPI contract (`docs/openapi.yaml`).

## Decision

### 1. Client-side local state and sync lifecycle (paired with `hexablock-app` ADR-0009)

- The API assumes clients operate offline-first, storing per-variant progress, a per-`gameId` pending-sync marker, downloaded level definitions, and the level sync cursor (`updatedAfter`) locally in SQLite (drift), while keeping the Bearer JWT in OS secure storage (`flutter_secure_storage`) and device-only preferences in `shared_preferences`.
- Clients trigger progress sync (`PUT /api/v1/progress/sync`) only when both a token and connectivity are available: immediately after registration or sign-in, when connectivity returns, in the background after finishing a game or level, and on demand.
- Level sync (`GET /api/v1/levels`) is public and independent of authentication; clients may run it on launch, sign-in, connectivity recovery, or on demand.

### 2. Idempotent and commutative merge exclusively in the API (`PUT /api/v1/progress/sync`)

- **Single source of merge logic:** cross-session and cross-device progress merging lives exclusively in the API, inside a pure, deterministic domain operation (`PlayerProgress.mergeWith`) in `src/modules/progress/domain/` with no I/O or framework dependencies (C-05, NFR-03, ADR-0004). The client never duplicates server merge logic; it sends its local progress for a `gameId`, receives the merged state in `200 OK`, reconciles it locally through `IProgressModel` without regressing newer in-flight records, and clears its pending flag only when nothing local is better than the response (FR-12, FR-21; `hexablock-app` ADR-0009).
- **Generic over `gameId` and P-1 key-value `stats`:** one endpoint (`PUT /api/v1/progress/sync`) and one use case (`SyncProgressUseCase`) serve all variants (C-22). `gameId` determines the progress mode (`ENDLESS` or `LEVELS`) and allowed metric keys, bounds, and comparison order via the variant's catalog configuration (`VariantStatsConfig` / `games.stats_config`, decision P-1), never through per-game controllers, conditionals, or columns. Every submitted stat value is bounded to signed 32-bit integers (`0`–`2147483647`, `SubmittedStatsMap`, NFR-06c).
- **Endless variants (`ENDLESS`: `hexa-lines`, `hexa-merge`):**
  - Accepts `stats` (for example `{ "score": 4250 }`) and `achievedAt` as a required pair, or neither (pull-only sync to retrieve existing remote progress without overwriting, returning `stats: null` and `achievedAt: null` when no record exists yet). Rejects `levels` with `400 VALIDATION_ERROR`.
  - Validates `stats` against the variant's `VariantStatsConfig` (`score` ≥ 0 for `hexa-lines` and `hexa-merge`; unknown keys are rejected with `400 VALIDATION_ERROR`).
  - Merge rule: `GameResult.isBetterThan` keeps the better `stats` result under the variant's configured `RANK-1` order (`stats.score` DESC for `hexa-lines` and `hexa-merge`), breaking ties by earlier `achievedAt`.
- **Level-based variants (`LEVELS`: `hexa-fit`, `hexa-sort`):**
  - Accepts `levels`, an array of completed level records (`{ levelId, stats, achievedAt }`; presence implies completion, so there is no `completed` boolean). Rejects top-level `stats` or `achievedAt` with `400 VALIDATION_ERROR`.
  - Validates that every `levelId` exists (`404 LEVEL_NOT_FOUND` if unknown) and belongs to `gameId` (`400 VALIDATION_ERROR` otherwise). Validates each item's `stats` map generically against `VariantStatsConfig` (decision P-1): `hexa-fit` requires `stars` (1–3), `moves` (≥ 1), and `seconds` (≥ 0) and forbids unknown keys such as `score`; `hexa-sort` requires `stars` (1–3) and `moves` (≥ 1), allows optional informative `score` (≥ 0, `SCORE-1`), and forbids unknown keys such as `seconds`.
  - Merge rule: take the set union of completed levels (never deletes a completed level). When a `levelId` exists on both sides, `LevelResult.isBetterThan` keeps the better record under the variant's configured **`RANK-1`** order over `stats` plus earlier `achievedAt`:
    - `hexa-fit`: `stats.stars` DESC, `stats.moves` ASC, `stats.seconds` ASC, `achievedAt` ASC.
    - `hexa-sort`: `stats.stars` DESC, `stats.moves` ASC, `achievedAt` ASC (`stats.score` does not alter leaderboard ranking per `SCORE-1`, and is preserved with the winning record).
  - **Final tie-breaker for commutativity:** `LevelResult.isBetterThan` applies the variant's configured `mergeTieBreakers` (for `hexa-sort`, `stats.score` DESC, matching D4) after `RANK-1` and `achievedAt`, guaranteeing a strict total order even when two submissions tie on every `RANK-1` stat and timestamp but carry different informative stat values.
- **Commutativity and idempotency:** `PlayerProgress.mergeWith` satisfies `merge(A, B) = merge(B, A)` and `merge(A, A) = A`. Network retries, duplicate submissions, or out-of-order syncs from multiple devices never corrupt or duplicate progress.
- **Leaderboard alignment:** global leaderboards for `LEVELS` variants (`GET /api/v1/leaderboards/{gameId}`, `RANK-3`) aggregate directly over each user's merged best per-level records (`RANK-2`), so totals are never stored redundantly and never drift out of sync with merged progress.

### 3. Client achievement timestamps and future-date rejection

- Results carry the device's UTC timestamp (`achievedAt`, top-level for `ENDLESS` variants and per-item inside `levels[]` for `LEVELS` variants) recorded at the moment the player achieved the `stats` result, so offline results keep their true achievement time for `RANK-1` and `RANK-3` tie-breaking.
- The API validates every incoming `achievedAt` in `PlayerProgress.fromSubmission` using `ClockSkewTolerance` against its own injected `Clock` port (never `Date.now()` directly in the domain, supporting deterministic tests per NFR-03/NFR-05).
- Any timestamp more than **5 minutes (300 seconds)** ahead of server UTC time is rejected with `400 VALIDATION_ERROR` (`details` naming the offending field), and no part of the sync payload is persisted.

### 4. Incremental level delivery (`GET /api/v1/levels`)

- `GET /api/v1/levels` is public (`security: []`, FR-23, ADR-0006) and accepts optional `gameId` and optional `updatedAfter` (ISO-8601 UTC). Requesting an endless `gameId` fails with `400 GAME_HAS_NO_LEVELS`.
- Before executing the query, the API captures a server UTC timestamp from its `Clock` port and returns it in `data.syncedAt` alongside `data.levels`.
- When `updatedAfter` is provided, the API returns all levels with `updatedAt >= updatedAfter`, ordered by `gameId` ASC, `number` ASC.
  - Using server-issued `syncedAt` as the client's next `updatedAfter` cursor eliminates client clock-skew gaps.
  - Using inclusive `>=` ensures a level written at the exact cursor timestamp is never skipped; any boundary duplicate is harmlessly absorbed by the client via `version` comparison (`remote.version > local.version`).
- Each item in `data.levels` is the exact level document defined by `docs/schemas/level.schema.json` (ADR-0004); `updatedAt` stays in persistence metadata and is not added to the level document.
- New levels carry monotonically increasing `number` values so clients append them at the end of the variant's progression list (`LEVEL-1`), while updates to existing levels require an ADMIN `PUT` with a strictly greater `version` (ADR-0006).

### 5. Guest-to-account transition and `401` handling

- Both `POST /api/v1/auth/register` (`201`) and `POST /api/v1/auth/login` (`200`) immediately issue a signed Bearer JWT containing `sub` (`UserId`), `role` (`PLAYER` or `ADMIN`), `iat`, and `exp` (FR-20, NFR-06d).
- Default JWT lifetime is **7 days (`604800` seconds)**, configurable by environment variable, with no refresh-token endpoint. This keeps the auth surface small for an offline-first mobile app while limiting token exposure.
- Because `PUT /api/v1/progress/sync` merges local progress into an empty or existing server record without overwriting, a guest who registers or signs in immediately syncs all accumulated offline progress with zero loss.
- If a token expires or is invalid, protected endpoints (`GET /api/v1/progress`, `PUT /api/v1/progress/sync`) return `401 UNAUTHORIZED` in the standard error envelope (FR-25a). Clients clear only the stored token, keep all local progress and pending markers intact, continue working offline, and sync once the user signs in again.

## Alternatives considered

| Option                                                                    | Why not                                                                                                                                                                                                       |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Last-write-wins (replace server progress with client payload)             | Playing offline on one device would overwrite higher scores or completed levels synced earlier from another device, violating FR-12 and FR-21.                                                                |
| Duplicate merge logic in both client and API                              | Two implementations of `RANK-1` tie-breaking can diverge over time; keeping merge exclusively in the API's `PlayerProgress.mergeWith` preserves a single source of truth (ADR-0004).                          |
| Server-assigned timestamps (`now()` on sync) instead of device timestamps | Offline records synced days later would receive the sync time instead of the achievement time, distorting `RANK-1` tie-breakers when a player reconnects.                                                     |
| Strict `timestamp <= serverNow` with zero skew margin                     | Minor clock drift (seconds to a couple of minutes) on mobile phones would cause legitimate sync requests to fail with `400`. A 5-minute margin absorbs benign drift while blocking arbitrary future dates.    |
| Short-lived JWTs with refresh tokens                                      | Adds token rotation, revocation state, and extra endpoints outside project scope; a 7-day JWT with clean `401` recovery that never loses local data fits offline-first play.                                  |
| Strict `updatedAt > updatedAfter` or client-clock cursor for level sync   | Client clocks can drift ahead of the server and miss updates; strict `>` can skip levels modified within the same timestamp tick. Server-issued `syncedAt` with `>=` and `version` deduplication is gap-free. |

## Consequences

- `PlayerProgress.mergeWith` in `src/modules/progress/domain/` becomes the single, unit-tested authority for progress conflict resolution, with dedicated tests verifying commutativity, idempotency, and `RANK-1` tie-breaks (including `GameResult.isBetterThan` and `LevelResult.isBetterThan` driven by `VariantStatsConfig` and configured `mergeTieBreakers`).
- `PlayerProgress.fromSubmission` with `ClockSkewTolerance` is unit- and integration-tested separately for validating incoming submissions and rejecting future timestamps beyond 5 minutes (C-24a).
- Both progress validation and `listLevels` (`syncedAt`) require an injected `Clock` port in layer 2 so all time-dependent behavior is deterministic in unit and integration tests (NFR-03).
- `GET /api/v1/progress` remains available for read-only inspection, while `PUT /api/v1/progress/sync` is the standard write/reconciliation path for clients (including empty-payload pull syncs).
- Clients must treat `data.syncedAt` as an opaque server cursor and must never synthesize `updatedAfter` from the device clock.
- Contract tests against `docs/openapi.yaml` (C-26) verify the request/response examples for `PUT /api/v1/progress/sync`, `GET /api/v1/levels`, `400 VALIDATION_ERROR` on future timestamps, and `401 UNAUTHORIZED`.

## Where it is implemented

| Decision                                                                | Code                                                                                                                                 | Verified by                                                                   |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| One endpoint and one use case for every variant                         | `SyncProgressUseCase` (`src/modules/progress/application/use-cases/`) and `ProgressController`                                       | `test/e2e/progress.e2e-spec.ts` for the four variants                         |
| The merge lives in the aggregate and is idempotent and commutative      | `PlayerProgress.mergeWith` (`src/modules/progress/domain/player-progress.ts`)                                                        | `test/unit/progress/player-progress.spec.ts`                                  |
| One merge at a time per user and variant                                | `PrismaProgressRepository.syncWithLock`, a `pg_advisory_xact_lock` inside the transaction                                            | `test/e2e/progress-concurrency.e2e-spec.ts` on a real PostgreSQL in CI        |
| Device timestamps, 5 minutes of tolerance                               | `ClockSkewTolerance` and `PlayerProgress.fromSubmission`, with the `Clock` port                                                      | `test/unit/progress/` and the `400` case of the e2e suite                     |
| Statistics validated by the variant's configuration, at most 2147483647 | `VariantStatsConfig.validateStats` (`src/shared/domain/variant-stats-config.ts`)                                                     | `test/unit/shared/value-objects.spec.ts` and the `400` cases of the e2e suite |
| Incremental level delivery with a server cursor                         | `ListLevelsUseCase` (`syncedAt`) and `PrismaLevelRepository.findAll` (`updatedAt >= updatedAfter`, ordered by `gameId` and `number`) | `test/e2e/levels.e2e-spec.ts`                                                 |
| JWT of 7 days, no refresh token, `401` without a session                | `JwtTokenIssuer`, `JwtAuthGuard`, `DEFAULT_JWT_EXPIRES_IN_SECONDS`                                                                   | `test/e2e/accounts.e2e-spec.ts`                                               |
| The contract examples hold                                              | `docs/openapi.yaml`                                                                                                                  | `test/e2e/openapi-contract.e2e-spec.ts`                                       |

## History of the decision

Each line is a change of course after the proposal; the text above describes the final state.

- **2026-11-28 — proposed** ([#26](https://github.com/hexablock-ucab/hexablock-api/pull/26)): the result had fixed fields per variant (`highScore` and `highScoreAt`, then `stars`, `moves` and `seconds` per level).
- **2026-12-03 — generic statistics** ([#33](https://github.com/hexablock-ucab/hexablock-api/pull/33); this text was aligned in [#41](https://github.com/hexablock-ucab/hexablock-api/pull/41)): the result became a map of statistic keys to integers, described by `VariantStatsConfig`, so a variant needs no new column or schema.
- **2026-12-08 — integer limit** ([#38](https://github.com/hexablock-ucab/hexablock-api/pull/38)): the review found that a statistic above 2147483647 broke the ranking casts, so every submitted value is limited to a signed 32-bit integer.
- **2026-12-09 — submission as a domain type** ([#45](https://github.com/hexablock-ucab/hexablock-api/pull/45)): the use case translates the request into `ProgressSubmission` (read only, endless or levels) and the aggregate decides whether it fits the variant's mode, instead of three flags that described the HTTP body. `GET /progress` without `gameId` now loads whole aggregates.
- **2026-12-11 — accepted**, after the whole decision was implemented and verified in the table above.

## References

- `docs/openapi.yaml` — REST API contract (D5): `/auth/*`, `/progress`, `/progress/sync`, `/levels`, `/leaderboards/*`.
- `docs/adr/0004-contract-first-generic-gameid-model.md` — contract-first model by `gameId` and server-only progress merge.
- `docs/adr/0006-admin-only-level-changes.md` — public level reads and ADMIN-only level writes.
- `hexablock-app` `docs/adr/0009-offline-sync.md` — paired client ADR (local storage, sync triggers, `LevelBuilder` fault isolation, and `401` handling).
- `docs/level-format.md` and `docs/schemas/level.schema.json` — canonical level document format and `version` rules.
- Martin, _Clean Architecture_ (2017), chapter 20 (Entities) and chapter 22 (The Clean Architecture).
