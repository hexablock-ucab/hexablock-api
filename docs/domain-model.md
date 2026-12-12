# Domain model and data model — HexaBlock Suite API

**Status:** Updated for P-1 generic key-value statistics (task [0009](../odd/tasks/0009-openapi-key-value-stats.md), building on task [0007](../odd/tasks/0007-data-model.md), deliverable D4, PR #27).
**Requirements:** C-05, C-22, C-29, C-31, C-32, C-33, FR-20 to FR-23, FR-25, NFR-02, NFR-03, NFR-06.
**ADRs:** [0002](adr/0002-nestjs-and-postgresql.md), [0003](adr/0003-clean-architecture-in-nestjs.md), [0004](adr/0004-contract-first-generic-gameid-model.md), [0006](adr/0006-admin-only-level-changes.md), [0009](adr/0009-tactical-ddd-in-the-api-domain.md) (_Proposed_, tactical DDD without strategic DDD); ADR-0008 (offline sync, _Proposed_) and [`docs/openapi.yaml`](openapi.yaml) (D5) for the merge, timestamp and ranking rules.

This document lists every domain class of the API with its role and its aggregate (`AGENTS.md` §4, _Domain model_), the glossary of the concepts, and the PostgreSQL tables that persist them. A pull request that adds, renames or removes a domain class or a table updates this document in the same pull request.

## Contents

1. [Modeling rules](#1-modeling-rules)
2. [Domain classes by module](#2-domain-classes-by-module)
3. [Glossary](#3-glossary)
4. [Relational model (PostgreSQL)](#4-relational-model-postgresql)
5. [Entity-relationship diagram](#5-entity-relationship-diagram)

## 1. Modeling rules

The API domain uses **tactical DDD without strategic DDD** (C-32, ADR-0009, `AGENTS.md` §4): entities, aggregates that protect their invariants, one repository per aggregate, and value objects where they add a rule. There are no bounded contexts, context maps, anti-corruption layers or shared kernels: the modules of ADR-0003 (`accounts`, `progress`, `levels`) package code by component and share one glossary, and `src/shared/` holds common code, not a shared kernel. Domain services and domain events are not used today: every rule belongs to one aggregate and no part of the API reacts to an event (adding either requires a rule that demands it and a change to ADR-0009 first).

Every domain class carries one of four roles (`AGENTS.md` §4):

| Role               | Rules                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Aggregate root** | Entity that is the sole entry point of an aggregate. Compares by its identity value object. No setters and no public mutable fields; every change goes through a named operation on the root that checks the invariants of the whole aggregate before changing anything. Read-only getters only where something outside needs a value. Rebuilt from persistence by `static restore(...)`.                 |
| **Entity**         | Domain class that compares by its identity value object, with no setters and rebuilt via `static restore(...)`. An entity inside an aggregate is reached only through its root. `Game` is the only entity that is not an aggregate root: a read-only catalog entity outside every aggregate, read through the `GameCatalogReader` query port of `levels` (§2.4). |
| **Value object**   | Immutable; created only where a concept has a rule of its own (a format, a range, an order or an operation, C-32). Validates itself in `static create(...)` and throws a domain error when invalid; compares by value with `equals(other)`; operations return a new value.                                                                                                                                  |
| **Strategy**       | GoF Strategy selected by `gameId`: the level-schema validators. The only place where code may depend on a specific `gameId` (ADR-0003, `tool/architecture-rules.json`).                                                                                                                                                                                                                                    |

**Aggregates and repositories (ADR-0009):**

- **Three aggregates, one repository port each** (declared in each module's `application/ports/`):
  - `UserAccount` (`accounts`, port `UserRepository`): protects account identity, password hash and server-assigned role.
  - `PlayerProgress` (`progress`, port `ProgressRepository`): one per `(UserId, GameId)`, owns `GameResult`, `LevelResult` and `ResultStats` as internal value objects and enforces submission and merge invariants as one transactional unit.
  - `LevelDefinition` (`levels`, port `LevelRepository`): protects level identity, document validity and strictly increasing `version`.
- **No repository for internal parts or queries:** there is no repository for `GameResult`, `LevelResult`, `ResultStats` or any value object. Leaderboards are read-only queries (`LeaderboardQuery`) returning application read models; `Game` is a read-only catalog entity read through `GameCatalogReader` (§2.4).
- **References between aggregates use identity only** (`UserId`, `LevelId`, `GameId`), never another aggregate object. One aggregate changes per use case.

Time, identifiers and randomness come from ports of layer 2 (`Clock`, `IdGenerator`); the domain receives them as parameters (`now: Timestamp`), never calls `Date.now()` or `crypto.randomUUID()` (NFR-03).

Domain errors extend `DomainError` (`shared`) and carry a stable code; the single exception filter of layer 3 maps each code to an HTTP status and the error envelope of the contract (FR-25a). The codes match `ErrorCode` of `docs/openapi.yaml`.

## 2. Domain classes by module

Each module owns its domain folder (`src/modules/<module>/domain/`); `src/shared/domain/` holds only what two or more modules need, because a module cannot import the domain of another one (ADR-0003).

### 2.1 `shared`

| Class              | Role                        | Aggregate         | Validation and behavior                                                                                                                                                                                                                                                                                                                                          | Requirements       |
| ------------------ | --------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `GameId`           | Value object                | Shared (identity) | Slug `^[a-z][a-z0-9-]{1,31}$` (2–32 characters). Open set: a new variant is a new value and a new row in `games`, never a new enum member.                                                                                                                                                                                                                       | C-22, C-32, FR-21  |
| `UserId`           | Value object                | Shared (identity) | UUID. Final ascending tie-break of every leaderboard. Created by the `IdGenerator` port of `accounts`.                                                                                                                                                                                                                                                           | C-32, FR-20, FR-22 |
| `LevelId`          | Value object                | Shared (identity) | `^[a-z][a-z0-9-]+-[0-9]{3}$` (6–64 characters), for example `hexa-fit-001`. Unique in the whole system. In `shared` because `progress` and `levels` both use it as an identity reference between aggregates.                                                                                                                                                     | C-32, FR-21, FR-23 |
| `ProgressMode`       | Value object                | Shared            | `ENDLESS` (best single result) or `LEVELS` (completed levels), reached through `ProgressMode.endless()` and `ProgressMode.levels()`. `isLevelBased()`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | FR-21, FR-22            |
| `Timestamp`          | Value object                | Shared            | A UTC instant with millisecond precision. `isAfter(other)`, `isBefore(other)`, `plusSeconds(n)`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | C-32                    |
| `VariantStatsConfig` | Value object                | Shared            | Generic key-to-integer statistics and ranking configuration of a variant (decision P-1): `allowedStats` (stat key matching `^[a-z][a-zA-Z0-9_]{0,31}$` → `{ required, min, max? }`), `rankingOrder` (ordered `{ key, direction }` criteria for `RANK-1`), `mergeTieBreakers` (trailing criteria applied only in `PlayerProgress.mergeWith` after `achievedAt ASC` so merges remain strictly commutative on informative stats such as `score` in `hexa-sort`), and `globalRankingOrder` (for `LEVELS` variants, `RANK-3` criteria mixing summed stat keys and `levelsCompleted`). `validateStats(entries)` throws `VALIDATION_ERROR` naming the offending key; `compare(a, b, includeMergeTieBreakers)` compares two results deterministically. Loaded from `games.stats_config` on `Game` (§2.4) and consumed by `progress` (§2.3) through `GameCatalog`, so no code in `progress` names a `gameId`. | C-22, C-33, FR-21, FR-22 |
| `DomainError`      | Base class of domain errors | —                 | Answers `code()` and `details()` (optional field details); the exception filter builds the error envelope from them.                                                                                                                                                                                                                                                                                                                       | FR-25a             |
| `GameHasNoLevelsError`, `LevelNotFoundError` | Domain errors | — | `GAME_HAS_NO_LEVELS` (400) and `LEVEL_NOT_FOUND` (404). In `shared` because both `levels` and `progress` raise them: one class per concept. | FR-25a |

**Application-layer types (`src/shared/application/`):** pagination is an application concern, not a domain rule, so `PageRequest` (value object: `limit` 1–100, default 50; `offset` ≥ 0, default 0; FR-22) lives in `src/shared/application/`.

### 2.2 `accounts`

Aggregate: **`UserAccount`** · Repository port: `UserRepository` (`src/modules/accounts/application/ports/`).

| Class           | Role                      | Aggregate     | Attributes, operations and rules                                                                                                                                                                                                                                                                                                                                                                                     | Requirements                               |
| --------------- | ------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `UserAccount`   | Aggregate root (`UserId`) | `UserAccount` | `userId`, `email`, `username`, `passwordHash`, `role`, `createdAt` (read-only getters). `static register(id, email, username, passwordHash, now)` always assigns `PLAYER` (the request body never sets a role). `static createAdmin(id, email, username, passwordHash, now)` is used only by the seed (`prisma/seed.ts`), which builds the ADMIN with the value objects below and the Argon2id hasher from the credentials in the environment variables, and never touches an existing account. `isAdmin()`. `static restore(...)`. | FR-20, NFR-06a, NFR-06d, NFR-06e, ADR-0006 |
| `Email`         | Value object              | `UserAccount` | Trimmed and lower-cased on creation; at most 254 characters; one `@` with a non-empty local part and domain.                                                                                                                                                                                                                                                                                                         | FR-20, NFR-06c                             |
| `Username`      | Value object              | `UserAccount` | `^[A-Za-z0-9_]{3,30}$`. Keeps the case the player chose for display; `equals` and uniqueness compare case-insensitively (`normalized()` returns the lower-case form).                                                                                                                                                                                                                                                | FR-20, FR-22                               |
| `PlainPassword` | Value object              | `UserAccount` | 12 to 128 characters, no composition rules. Never persisted and never logged; it exists only between the DTO and the `PasswordHasher` port.                                                                                                                                                                                                                                                                          | NFR-06b                                    |
| `PasswordHash`  | Value object              | `UserAccount` | Non-empty encoded Argon2id hash produced by the `PasswordHasher` port (layer 2 port, Argon2id adapter in layer 4). The domain never hashes or verifies.                                                                                                                                                                                                                                                              | NFR-06a, ADR-0002                          |
| `Role`          | Value object              | `UserAccount` | `PLAYER` or `ADMIN`. `isAdmin()`. The authorization aspect (C-08) does not ask the role a question: each use case is wrapped with the list of roles allowed to run it (`allowedRoles`, ADR-0006), so the rule that only `ADMIN` changes levels is that list in the module wiring.                                                                                                                                                                                                                                                                                                          | FR-23, NFR-06d, ADR-0006                   |

Errors: `EmailTaken` (`EMAIL_TAKEN`, 409), `UsernameTaken` (`USERNAME_TAKEN`, 409), `InvalidCredentials` (`INVALID_CREDENTIALS`, 401; the same error whether the email or the password is wrong).

Published through `src/modules/accounts/index.ts`: the input ports `IRegisterUseCase`, `ISignInUseCase` and the query `IFindUsernamesUseCase` (`UserId[]` → `UserId`–`Username` pairs) the leaderboard needs, with their input and output types; the token guard. No domain class and no use-case class leaves the module; the Nest module and its injection tokens leave through `src/modules/accounts/frameworks/index.ts`, which only the `*.module.ts` files import.

### 2.3 `progress`

Aggregate: **`PlayerProgress`** (owns `GameResult`, `LevelResult` and `ResultStats` as internal value objects; references `UserAccount`, `Game` and `LevelDefinition` only by `UserId`, `GameId` and `LevelId`) · Repository port: `ProgressRepository` (`src/modules/progress/application/ports/`).

| Class                | Role                                 | Aggregate        | Attributes, operations and rules                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Requirements             |
| -------------------- | ------------------------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ |
| `PlayerProgress`     | Aggregate root (`UserId` + `GameId`) | `PlayerProgress` | One per user and variant. `userId`, `gameId`, `mode`, `endlessResult: GameResult \| null` (`ENDLESS` only), `levelResults: ReadonlyMap<LevelId, LevelResult>` (`LEVELS` only). `static empty(userId, gameId, mode)`. `static fromSubmission({ userId, gameId, mode, statsConfig, submission, levelsOfGame, now })` checks the submission rules below; `submission` is a `ProgressSubmission`: `{ kind: 'read-only' }`, `{ kind: 'endless', stats, achievedAt }` or `{ kind: 'levels', levels }`, which the use case builds from the request, so no field of the HTTP body reaches the domain. `equals(other)` compares identity, `(userId, gameId)`, as every aggregate root does. `mergeWith(incoming, statsConfig)` requires the same identity and mode and returns a new `PlayerProgress` keeping the better `GameResult` (`ENDLESS`), or the union of completed levels keeping for each level present on both sides the better `LevelResult` (`LEVELS`), using `isBetterThan(other, statsConfig)`; it is commutative (`a.mergeWith(b, cfg)` and `b.mergeWith(a, cfg)` hold the same results) and idempotent (`a.mergeWith(a, cfg)` holds the results of `a`), because `isBetterThan` (with `statsConfig.mergeTieBreakers`) is a strict total order over the stored values, and it is the only implementation of the merge rule (ADR-0004, ADR-0008). Questions: `bestResultFor(levelId)`, `hasCompleted(levelId)`, `completedLevelCount()`. `static restore(...)`. | FR-12, FR-21, C-22       |
| `ResultStats`        | Value object                         | `PlayerProgress` | Internal value object of `PlayerProgress` (decision P-1; replaces variant-coupled `Score`, `StarCount`, `MoveCount` and `ElapsedTime` classes): immutable, non-empty `ReadonlyMap<string, number>` of stat key (`^[a-z][a-zA-Z0-9_]{0,31}$`) → integer ≥ 0. `static create(entries, statsConfig: VariantStatsConfig)` delegates required-key, allowed-key and min/max range checks to `statsConfig.validateStats(entries)` (throwing `VALIDATION_ERROR` naming the offending key). `static restore(entries)` rebuilds from persisted JSONB. `get(key)`, `entries()`, `equals(other)` (order-independent value equality). Built-in keys: `score` (`hexa-lines`, `hexa-merge`); `stars`, `moves`, `seconds` (`hexa-fit`); `stars`, `moves`, optional `score` (`hexa-sort`). | C-22, C-32, C-33, FR-21  |
| `Result`             | Value object (abstract)              | `PlayerProgress` | Base of `GameResult` and `LevelResult`: `stats: ResultStats`, `achievedAt: Timestamp`, and the one order that decides which of two results is better (`outranks`: `statsConfig.compare`, then a canonical tie-break that keeps the merge strictly commutative). | FR-21, C-33 |
| `GameResult`         | Value object                         | `PlayerProgress` | Internal value object of `PlayerProgress` (replaces `HighScoreRecord`; no repository of its own): a `Result`. `static create(stats, achievedAt, statsConfig)` validates `stats` via `ResultStats.create`. `isBetterThan(other, statsConfig)`: compares via `statsConfig.rankingOrder` (for `hexa-lines` and `hexa-merge`, higher `score`), then earlier `achievedAt` (RANK-1), then `statsConfig.mergeTieBreakers`.                                                                                                                                                                                                                                           | FR-21, FR-22, C-22       |
| `LevelResult`        | Value object                         | `PlayerProgress` | Internal value object of `PlayerProgress` (no repository of its own): the best result of a completed level: `levelId: LevelId`, `stats: ResultStats`, `achievedAt: Timestamp`. `static create(levelId, stats, achievedAt, statsConfig)` validates `stats` via `ResultStats.create`. Its existence means the level is completed, so there is no `completed` flag. `isBetterThan(other, statsConfig)` (RANK-1): evaluates `statsConfig.rankingOrder` (`stars` DESC, `moves` ASC, `seconds` ASC for `hexa-fit`; `stars` DESC, `moves` ASC for `hexa-sort`), then earlier `achievedAt`, then `statsConfig.mergeTieBreakers` (`score` DESC for `hexa-sort`, absent counts as lowest). The merge tie-breaker never affects a leaderboard (`score` is informative, SCORE-1); it only makes `mergeWith` strictly commutative when two results differ in `score` alone. | FR-21, FR-22, C-22, C-33 |
| `ClockSkewTolerance` | Value object                         | `PlayerProgress` | 300 seconds (ADR-0008). `accepts(achievedAt, now)` is false when `achievedAt` is more than 300 s after `now`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | FR-21, C-33              |

**Application-layer types (`src/modules/progress/application/`):** paginating and numbering ranks are application rules, not domain rules (`isBetterThan` stays in `domain/` above). The leaderboard query port and use cases use these immutable value objects in layer 2 (together with `PageRequest` from `src/shared/application/`):

| Class                        | Attributes and rules                                                                                                                                                                                                                             | Requirements |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| `Rank`                       | Integer ≥ 1. `static at(page: PageRequest, index: number)` returns `page.offset + index + 1`.                                                                                                                                                    | C-32, FR-22  |
| `MissingUsernameError`      | Domain error (`INTERNAL_ERROR`, detail on `userId`) thrown by `requireUsername` when the `UsernameDirectory` does not return a ranked user; the foreign keys make it impossible today, so the status stays 500 in the stable error format. | FR-25        |
| `EndlessLeaderboardEntry`    | `rank: Rank`, `userId`, `username`, `stats: ResultStats`, `achievedAt`.                                                                                                                                                                          | FR-22        |
| `LevelLeaderboardEntry`      | `rank: Rank`, `userId`, `username`, `stats: ResultStats`, `achievedAt`.                                                                                                                                                                          | FR-22        |
| `LevelBasedLeaderboardEntry` | `rank: Rank`, `userId`, `username`, `levelsCompleted`, `stats: ResultStats`, `achievedAt` (latest timestamp among the user's best level results). `levelsCompleted` and the summed `stats` are computed by the query (§4.3), never stored.       | FR-22        |

**Submission rules** checked by `PlayerProgress.fromSubmission` before anything is merged or saved; the first violation aborts the whole sync (ADR-0008):

1. `ENDLESS` accepts an `endless` or a `read-only` submission and rejects `levels`. `LEVELS` accepts a `levels` or a `read-only` submission and rejects an `endless` one, naming `stats` and `achievedAt` (`VALIDATION_ERROR`). The shape rules of the request itself (`stats` with `achievedAt`; an endless result or `levels`, not both) belong to `SyncProgressRequest` and are checked by the request DTO in layer 3.
2. Every `LevelId` belongs to `levelsOfGame`, the set of level ids of the `gameId` that the use case obtained from `levels` (`VALIDATION_ERROR`). A `LevelId` that does not exist at all is detected earlier by the use case (`LEVEL_NOT_FOUND`, 404).
3. Every `stats` map (top-level for `ENDLESS`, or per item in `levels` for `LEVELS`) satisfies the variant's `VariantStatsConfig` (checked in `ResultStats.create`).
4. Every `achievedAt` is accepted by `ClockSkewTolerance` against `now` from the `Clock` port (`VALIDATION_ERROR` naming the field).
5. A `LevelId` appears at most once in one submission.

**Leaderboard order.** The ranking orders are business rules configured per variant in `VariantStatsConfig` (`games.stats_config`); for paging, the adapter of the `LeaderboardQuery` port translates `rankingOrder` and `globalRankingOrder` into SQL over `stats` (§4.3), and the integration tests check that the SQL order equals the order of `isBetterThan` plus `userId` ascending.

Published through `src/modules/progress/index.ts`: nothing other modules need today.

### 2.4 `levels`

Aggregate: **`LevelDefinition`** · Repository port: `LevelRepository` (`src/modules/levels/application/ports/`).

**Why `Game` is a read-only catalog entity, not a fourth aggregate:** `games` is seeded configuration with no create, update or delete use case and no state-changing invariant to protect. Making `Game` an aggregate would create a write repository with no write operation, violating the one-repository-per-aggregate rule (ADR-0009). Instead, `Game` is a read-only catalog entity loaded through a read-only query port (`GameCatalogReader` inside `levels`, exposed to other modules through the input port `IFindGameUseCase`).

| Class                    | Role                       | Aggregate                 | Attributes, operations and rules                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Requirements                     |
| ------------------------ | -------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `LevelDefinition`        | Aggregate root (`LevelId`) | `LevelDefinition`         | `levelId`, `gameId`, `number: LevelNumber`, `version: LevelVersion`, `document: LevelDocument`, `uniquePayloadKey: string | null`, `updatedAt: Timestamp`. `static create(document, validator, now)` reads the identity fields from the document, runs the validator and keeps the key the validator computes. `revise(newDocument, validator, now)` returns the new definition only if `levelId`, `gameId` and `number` are unchanged (`VALIDATION_ERROR`, rule L1 of `docs/level-format.md`) and the new `version` is strictly greater (`LevelVersionNotGreater`, `LEVEL_VERSION_NOT_GREATER`, 409). `static restore(...)`. | FR-14, FR-23, ADR-0004, ADR-0006 |
| `LevelNumber`            | Value object               | `LevelDefinition`         | Integer ≥ 1; position of the level in the selector of its variant. New levels take the next number, so the client appends them (ADR-0008).                                                                                                                                                                                                                                                                                                                                                                                                           | C-32, FR-14                      |
| `LevelVersion`           | Value object               | `LevelDefinition`         | Integer ≥ 1. `isGreaterThan(other)`. The ADMIN or the file sets it; the API never computes it.                                                                                                                                                                                                                                                                                                                                                                                                                                                       | C-32, FR-14, FR-23               |
| `LevelDocument`          | Value object               | `LevelDefinition`         | The whole level as the JSON object of its file in `levels/`, whose shape `LevelDocumentSchema` (layer 3) checked against `docs/schemas/level.schema.json` before it reached the domain, through the output port `LevelDocumentChecker` that `CreateLevelUseCase` and `UpdateLevelUseCase` call first, behind the authorization aspect (401, then 403, then 400): the schema is the only place that describes the format (FR-23). The document trusts that shape and the domain checks only the rules the schema cannot express. Immutable deep copy; `equals` compares the canonical JSON. Exposes the common fields (`levelId`, `gameId`, `number`, `version`) and keeps the variant-specific `payload` opaque to everything but its validator.                                                                                                                                                                                              | FR-23, ADR-0004                  |
| `Game`                   | Entity (`GameId`)          | None (read-only catalog)  | Read-only catalog entity loaded from seeded `games`. `gameId`, `name: GameName`, `mode: ProgressMode`, `statsConfig: VariantStatsConfig`. `hasLevels()` is `mode.isLevelBased()`; asking for the levels of a game without levels gives `GAME_HAS_NO_LEVELS` (400). `static restore(...)`.                                                                                                                                                                                                                                                           | FR-21, FR-22, FR-23, NFR-01      |
| `GameName`               | Value object               | `Game` (read-only catalog)| Display name, 1–64 characters after trimming.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | C-32                             |
| `LevelSchemaValidator`   | Strategy (interface)       | `LevelDefinition`         | `gameId()`; `validate(document)` checks what the JSON Schema cannot on a single document (rules L1, L2 and the variant rules of `docs/level-format.md`) and throws `VALIDATION_ERROR`; `uniquePayloadKey(document): string \| null` returns an optional cross-level uniqueness key that the aggregate keeps and the database enforces (below). Stat schemas and ranking rules live on `Game.statsConfig` (P-1), not on the level validator.                                                                                                                                | FR-23, C-22, ADR-0004            |
| `HexaFitLevelValidator`  | Strategy (concrete)        | `LevelDefinition`         | Rules F1–F5 plus the PR #24 rule: when `solution` is present, no non-symmetric piece may arrive in the tray already in its solved orientation (FIT-2; a piece whose 6 rotations are not all identical must differ in shape from its solved orientation). `uniquePayloadKey()`: `null`.                                                                                                                                                                                                                                                                | FR-23, FR-44                     |
| `HexaSortLevelValidator` | Strategy (concrete)        | `LevelDefinition`         | Rules S1–S2. `uniquePayloadKey(document)`: returns `seed:<payload.tray.seed>`, which the database keeps unique per variant (below, API-08).                                                                                                                                                                                                                                                                                                                                                                                                     | FR-23                            |
| `LevelValidatorRegistry` | Strategy context           | `LevelDefinition`         | Holds one validator per `gameId`, filled in the composition root; `validatorFor(gameId)` throws `GAME_NOT_FOUND` when none is registered. A new level-based variant registers one validator and adds one row (with `stats_config`) to `games`; no endpoint, table or use case changes.                                                                                                                                                                                                                                                             | C-22, NFR-01                     |

**Cross-level seed uniqueness (Hexa Sort, API-08):** a `LevelSchemaValidator` is pure and checks one `LevelDocument` without I/O, so it cannot inspect other stored levels. The rule "no two levels of a variant share a key" therefore lives in one place, the database: the validator computes `uniquePayloadKey(document)` (`seed:<seed>` for Hexa Sort, `null` for Hexa Fit), `LevelDefinition` keeps it, the repository writes it to `levels.unique_payload_key`, and a partial unique index `(game_id, unique_payload_key) WHERE unique_payload_key IS NOT NULL` rejects a second holder, even when two ADMIN requests race. The repository adapter turns the violation into `400 VALIDATION_ERROR` on `payload` and names the level that holds the key. The use cases hold no copy of the rule, so `levels/application` stays generic over `gameId` (C-22) and `tool/check-levels.mjs` reads the same key from the validator.

Errors: `GameNotFound` (`GAME_NOT_FOUND`, 404), `GameHasNoLevels` (`GAME_HAS_NO_LEVELS`, 400), `LevelNotFound` (`LEVEL_NOT_FOUND`, 404), `LevelAlreadyExists` (`LEVEL_ALREADY_EXISTS`, 409: duplicate `levelId` or `(gameId, number)`), `LevelVersionNotGreater` (409).

Published through `src/modules/levels/index.ts`: the input ports `IListLevelsUseCase`, `ICreateLevelUseCase`, `IUpdateLevelUseCase`, and the queries `IFindGameUseCase` (`GameId` → `mode` and `VariantStatsConfig`), `IFindLevelIdsOfGameUseCase` (`GameId` → `LevelId[]`) and `IFindGamesOfLevelsUseCase` (`LevelId` → `GameId` of every level, without reading the documents) that `progress` needs (§4.1), with their input and output types. The Nest module and its injection tokens leave through `src/modules/levels/frameworks/index.ts`.

### 2.5 Primitives that stay primitive (C-32)

Per C-32 and ADR-0009, the API uses value objects where a concept has a rule of its own (format, range, order or operation) and keeps primitives where no rule applies:

| Primitive                                                               | Where                                                   | Why no value object                                                                                                                              |
| ----------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Booleans returned by questions (`hasCompleted`, `isAdmin`, `hasLevels`) | Domain                                                  | No rule beyond truth value (C-32).                                                                                                               |
| The integer index of an entry inside a page                             | `Rank.at(page, index)` (`progress/application`)         | A loop position that never leaves the method; it becomes a `Rank` at once.                                                                       |
| `levelsCompleted`                                                       | `LevelBasedLeaderboardEntry` (`progress/application`)   | Read-model count produced by SQL `COUNT(*)` in layer 3; never accepted as domain input.                                                          |
| Individual key/value integers inside `ResultStats`                      | `progress/domain`                                       | Decision P-1: `ResultStats` + `VariantStatsConfig` enforce every variant's key and range rules generically so new stat keys add no domain class. |
| JSON values inside `LevelDocument.payload`                              | `levels` domain                                         | The payload is opaque outside its validator; the validator turns what it reads into the value objects of its rules.                              |

Every other number or string of the domain and use cases carries a rule of its own and is modeled as one of the value objects above.

## 3. Glossary

One name per concept (`AGENTS.md` §4). Code, tests, diagrams, tables and documents use the English name and no synonym.

| English (code)              | Spanish                         | Meaning                                                                                                                                         |
| --------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Variant, `Game`             | Variante, juego                 | One of the puzzle games of the suite, identified by `GameId`.                                                                                   |
| `GameId`                    | Identificador de variante       | Slug such as `hexa-fit`; a dimension of the data, never a module or table.                                                                      |
| `GameCatalogReader`         | Lector del catálogo de juegos   | Read-only query port in `levels/application/ports/` that loads `Game` catalog entities from `games` (§2.4).                                     |
| `GameCatalog`               | Catálogo de juegos (puerto)     | Output port in `progress/application/ports/` whose adapter calls `levels` through `IFindGameUseCase` for `mode` and `VariantStatsConfig` (§4.1).     |
| `ProgressMode`              | Modelo de progreso              | `ENDLESS` (best single result) or `LEVELS` (completed levels).                                                                                  |
| Endless variant             | Variante sin fin                | Variant with `ENDLESS` mode (Hexa Lines, Hexa Merge).                                                                                           |
| Level-based variant         | Variante por niveles            | Variant with `LEVELS` mode (Hexa Fit, Hexa Sort).                                                                                               |
| `UserAccount`               | Cuenta de usuario               | A registered user with email, username, password hash and role.                                                                                 |
| `UserId`                    | Identificador de usuario        | UUID of a `UserAccount`.                                                                                                                        |
| `Email`                     | Correo electrónico              | Sign-in identifier, lower-case.                                                                                                                 |
| `Username`                  | Nombre de usuario               | Public name shown on the leaderboards.                                                                                                          |
| `PlainPassword`             | Contraseña                      | What the user types; never stored.                                                                                                              |
| `PasswordHash`              | Hash de la contraseña           | Argon2id hash; the only stored form of the password.                                                                                            |
| `Role` (`PLAYER`, `ADMIN`)  | Rol (jugador, administrador)    | Server-assigned authorization role.                                                                                                             |
| `PlayerProgress`            | Progreso del jugador            | Everything one user achieved in one variant.                                                                                                    |
| `ProgressSubmission`        | Envío de progreso               | What one sync sends, in domain types: read only, an endless result, or completed levels.                                                      |
| `ResultStats`               | Estadísticas de resultado       | Generic key → integer map of variant metrics (`score`; or `stars`, `moves`, `seconds`/`score`), validated by `VariantStatsConfig` (P-1).        |
| `VariantStatsConfig`        | Configuración de estadísticas   | Seeded per-variant stat schema, `RANK-1` / `RANK-3` ordering and merge tie-breakers stored in `games.stats_config` (P-1).                       |
| `Result`                    | Resultado                       | Statistics of one play with the moment they were achieved; the base of `GameResult` and `LevelResult`.                                         |
| `GameResult`                | Mejor resultado sin fin         | Best result of an endless variant: `ResultStats` with the UTC moment (`achievedAt`) it was achieved.                                            |
| `LevelResult`               | Mejor marca de un nivel         | Best result of a user on one completed level: `LevelId`, `ResultStats` and `achievedAt`.                                                        |
| `achievedAt`                | Fecha de logro                  | Device UTC time when a result was achieved.                                                                                                     |
| `ClockSkewTolerance`        | Tolerancia de reloj             | 300 s a client timestamp may be ahead of the server.                                                                                            |
| `PlayerProgress.mergeWith`  | Fusión del progreso             | Operation on `PlayerProgress` that merges two progress states (commutative and idempotent).                                                     |
| Sync                        | Sincronización                  | Sending local progress to be merged (`PUT /progress/sync`) and downloading new or changed levels (`GET /levels?updatedAfter=`).                 |
| Leaderboard                 | Ranking, tabla de clasificación | Ordered list of users of a variant or of a level.                                                                                               |
| `Rank`                      | Posición                        | 1-based position in a leaderboard (application layer).                                                                                          |
| Global leaderboard          | Ranking global                  | Leaderboard of a variant (RANK-1 or RANK-3).                                                                                                    |
| Level leaderboard           | Ranking por nivel               | Leaderboard of one level (RANK-1).                                                                                                              |
| `LevelDefinition`           | Nivel, definición de nivel      | A level of a level-based variant with its document.                                                                                             |
| `LevelId`                   | Identificador de nivel          | Stable id such as `hexa-fit-001`.                                                                                                               |
| `LevelNumber`               | Número de nivel                 | Position of the level in its variant.                                                                                                           |
| `LevelVersion`              | Versión del nivel               | Integer raised by whoever changes the level.                                                                                                    |
| `LevelDocument`             | Documento del nivel             | The JSON of the level, identical to its file in `levels/`.                                                                                      |
| `LevelSchemaValidator`      | Validador del formato de nivel  | Strategy that checks the rules of one variant's levels.                                                                                         |
| `syncedAt` / `updatedAfter` | Cursor de sincronización        | Server time returned by a level sync and sent back on the next one.                                                                             |

## 4. Relational model (PostgreSQL)

PostgreSQL with Prisma (ADR-0002). The Prisma schema lives in `src/shared/frameworks/`; its models are persistence types, and each repository adapter (layer 3) converts them to domain objects with `restore(...)` and back. The model is normalized: each fact is stored once. Naming: tables and columns in `snake_case`, plural table names; Prisma maps them to camelCase models with `@@map` and `@map`.

### 4.1 Ownership and queries between modules

| Table            | Owner module | Used by the repositories of |
| ---------------- | ------------ | --------------------------- |
| `users`          | `accounts`   | `accounts`                  |
| `games`          | `levels`     | `levels`                    |
| `levels`         | `levels`     | `levels`                    |
| `game_progress`  | `progress`   | `progress`                  |
| `level_progress` | `progress`   | `progress`                  |

- **Ownership:** only the repositories of the owner module read or write a table (ADR-0003). Prisma has one schema and one client in `shared/frameworks/` for technical reasons; owning a table means that no other module's adapter touches it.
- **Foreign keys across modules stay** (`game_progress → users, games`; `level_progress → users, levels`): they protect integrity in the database and do not create a code dependency. All of them are `ON DELETE RESTRICT` and `ON UPDATE RESTRICT`; the API deletes neither users nor levels, and identities never change.
- **No cross-module join.** When `progress` needs data of another module, its layer 2 declares a port and its layer 3 adapter calls the other module's `index.ts`:

| Port (in `progress/application/ports/`) | Adapter calls                          | Used for                                                                                                                                         |
| --------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GameCatalog`                           | `levels` → `IFindGameUseCase`          | `mode` and `VariantStatsConfig` of a `gameId`; `GAME_NOT_FOUND`                                                                                  |
| `LevelCatalog`                          | `levels` → `IFindLevelIdsOfGameUseCase`, `IFindGamesOfLevelsUseCase` | `levelsOfGame` for the submission rules; `levelId` → `gameId` of every level for `GET /progress` grouping (passed to `ProgressRepository.findAllForUser` as data) and for distinguishing `LEVEL_NOT_FOUND` vs wrong-game `VALIDATION_ERROR`; the level ids of the RANK-3 query; `LEVEL_NOT_FOUND` and `GAME_HAS_NO_LEVELS` for the level leaderboard |
| `UsernameDirectory`                     | `accounts` → `IFindUsernamesUseCase`   | Usernames of the users of one leaderboard page (at most 100 ids)                                                                                 |

A leaderboard costs two or three queries (catalog, page, usernames) instead of one join. With at most 100 entries per page and about 25 levels this cost is negligible, and replacing the database or splitting a module changes no query of another module (C-31, NFR-02).

### 4.2 Tables

#### `games` (owner: `levels`)

The catalog of variants: a fifth variant is a row, not a table (C-22, NFR-01). Seeded at start-up.

| Column          | Type          | Constraints                                                                   | Domain               |
| --------------- | ------------- | ----------------------------------------------------------------------------- | -------------------- |
| `game_id`       | `VARCHAR(32)` | PK; `CHECK (game_id ~ '^[a-z][a-z0-9-]{1,31}$')`                              | `GameId`             |
| `name`          | `VARCHAR(64)` | NOT NULL                                                                      | `GameName`           |
| `progress_mode` | `VARCHAR(16)` | NOT NULL; `CHECK (progress_mode IN ('ENDLESS', 'LEVELS'))`                    | `ProgressMode`       |
| `stats_config`  | `JSONB`       | NOT NULL; `CHECK (jsonb_typeof(stats_config) = 'object')`                     | `VariantStatsConfig` |

`stats_config` parameterizes validation and `RANK-1`..`RANK-3` ordering over generic key-value `stats` for every variant (decision P-1), without adding columns to `game_progress` or `level_progress`:

| `game_id`    | `allowedStats`                                                                           | `rankingOrder` (RANK-1)                             | `mergeTieBreakers`   | `globalRankingOrder` (RANK-3)                                         |
| ------------ | ---------------------------------------------------------------------------------------- | --------------------------------------------------- | -------------------- | --------------------------------------------------------------------- |
| `hexa-lines` | `score` (`required`, `min: 0`)                                                           | `score DESC`                                        | `[]`                 | — (`ENDLESS` uses `rankingOrder`)                                     |
| `hexa-merge` | `score` (`required`, `min: 0`)                                                           | `score DESC`                                        | `[]`                 | — (`ENDLESS` uses `rankingOrder`)                                     |
| `hexa-fit`   | `stars` (`req`, `1..3`), `moves` (`req`, `min: 1`), `seconds` (`req`, `min: 0`)          | `stars DESC`, `moves ASC`, `seconds ASC`            | `[]`                 | `stars DESC`, `levelsCompleted DESC`, `moves ASC`, `seconds ASC`      |
| `hexa-sort`  | `stars` (`req`, `1..3`), `moves` (`req`, `min: 1`), `score` (`optional`, `min: 0`)       | `stars DESC`, `moves ASC`                           | `score DESC`         | `stars DESC`, `levelsCompleted DESC`, `moves ASC`                     |

Because every stat key in `stats_config` is seeded configuration validated against `^[a-z][a-zA-Z0-9_]{0,31}$` inside `VariantStatsConfig`, both domain comparisons and leaderboard SQL builders read the keys safely with zero variant conditionals (`C-22`).

#### `users` (owner: `accounts`)

| Column          | Type             | Constraints                                                         | Domain                                        |
| --------------- | ---------------- | ------------------------------------------------------------------- | --------------------------------------------- |
| `user_id`       | `UUID`           | PK                                                                  | `UserId`                                      |
| `email`         | `VARCHAR(254)`   | NOT NULL; UNIQUE; `CHECK (email = lower(email))`                    | `Email`                                       |
| `username`      | `VARCHAR(30)`    | NOT NULL; unique index on `lower(username)`                         | `Username`                                    |
| `password_hash` | `VARCHAR(255)`   | NOT NULL                                                            | `PasswordHash` (Argon2id; never the password) |
| `role`          | `VARCHAR(16)`    | NOT NULL; DEFAULT `'PLAYER'`; `CHECK (role IN ('PLAYER', 'ADMIN'))` | `Role`                                        |
| `created_at`    | `TIMESTAMPTZ(3)` | NOT NULL                                                            | `Timestamp` from the `Clock` port             |

The unique index on `lower(username)` makes `Hexa_Master` and `hexa_master` the same name while keeping the case the player chose; Prisma declares it in the migration SQL because its schema language has no expression indexes. `EMAIL_TAKEN` and `USERNAME_TAKEN` come from the two unique constraints, so two concurrent registrations cannot both win.

#### `levels` (owner: `levels`)

Each level is stored as the same document as its file in `levels/` (ADR-0004), plus copies of its identity fields in indexed columns.

| Column       | Type             | Constraints                                                   | Domain                                                                  |
| ------------ | ---------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `level_id`   | `VARCHAR(64)`    | PK                                                            | `LevelId`                                                               |
| `game_id`    | `VARCHAR(32)`    | NOT NULL; FK → `games(game_id)`                               | `GameId`                                                                |
| `number`     | `INTEGER`        | NOT NULL; `CHECK (number >= 1)`; UNIQUE (`game_id`, `number`) | `LevelNumber`                                                           |
| `version`    | `INTEGER`        | NOT NULL; `CHECK (version >= 1)`                              | `LevelVersion`                                                          |
| `definition` | `JSONB`          | NOT NULL                                                      | `LevelDocument`                                                         |
| `unique_payload_key` | `VARCHAR(64)` | NULL; UNIQUE (`game_id`, `unique_payload_key`) where not null | `LevelDefinition.uniquePayloadKey`                                      |
| `updated_at` | `TIMESTAMPTZ(3)` | NOT NULL                                                      | `Timestamp` from the `Clock` port on every create, update or seed write |

- `level_id`, `game_id`, `number` and `version` are copied from `definition` by the repository adapter in the same write, and the use case has already checked that they agree (rule L1). They are the only fields the API queries, so the payload stays opaque JSON and a new variant needs no new column. `GET /levels` returns `definition` unchanged.
- `updated_at` is persistence metadata for `updatedAfter`: it is not in the document and not in the response items.
- UNIQUE (`game_id`, `number`) gives `LEVEL_ALREADY_EXISTS` for a duplicate number, and the PK for a duplicate `level_id`.
- An update is a single `UPDATE … WHERE level_id = $1 AND version < $2`; zero affected rows means `LEVEL_VERSION_NOT_GREATER`, so two concurrent ADMIN updates cannot both win. The seed uses the same condition (ADR-0004).
- No GIN index on `definition`: no query filters by the contents of the document.

#### `game_progress` (owner: `progress`)

The best result of a user in an endless variant, stored generically as key-value `stats` (decision P-1). A level-based variant has no row here: its progress is the set of its `level_progress` rows, so there are no total columns and no half-empty rows.

| Column        | Type             | Constraints                                             | Domain                                              |
| ------------- | ---------------- | ------------------------------------------------------- | --------------------------------------------------- |
| `user_id`     | `UUID`           | PK (`user_id`, `game_id`); FK → `users(user_id)`        | `UserId`                                            |
| `game_id`     | `VARCHAR(32)`    | PK; FK → `games(game_id)`                               | `GameId`                                            |
| `stats`       | `JSONB`          | NOT NULL; `CHECK (jsonb_typeof(stats) = 'object')`      | `GameResult.stats` (`ResultStats`, e.g. `{"score": 4250}`) |
| `achieved_at` | `TIMESTAMPTZ(3)` | NOT NULL                                                | `GameResult.achievedAt` (device time)               |
| `updated_at`  | `TIMESTAMPTZ(3)` | NOT NULL                                                | Server sync timestamp (`Clock` port; persistence metadata) |

- That a row belongs to an `ENDLESS` game and that `stats` conforms to `games.stats_config` are checked in the domain through `GameCatalog` (`VariantStatsConfig`); a `CHECK` cannot read `games` without a trigger, and a trigger would put a business rule in the database.
- `updated_at` is persistence metadata written on every insert/update and is never returned in API responses (matching `levels.updated_at`).

#### `level_progress` (owner: `progress`)

The best result of a user on a completed level (RANK-2: one row per user and level), stored generically as key-value `stats` (decision P-1).

| Column        | Type             | Constraints                                             | Domain                                                              |
| ------------- | ---------------- | ------------------------------------------------------- | ------------------------------------------------------------------- |
| `user_id`     | `UUID`           | PK (`user_id`, `level_id`); FK → `users(user_id)`       | `UserId`                                                            |
| `level_id`    | `VARCHAR(64)`    | PK; FK → `levels(level_id)`                             | `LevelId`                                                           |
| `stats`       | `JSONB`          | NOT NULL; `CHECK (jsonb_typeof(stats) = 'object')`      | `LevelResult.stats` (`ResultStats`, e.g. `{"stars": 3, "moves": 4, "seconds": 22}`) |
| `achieved_at` | `TIMESTAMPTZ(3)` | NOT NULL                                                | `LevelResult.achievedAt` (device time)                              |
| `updated_at`  | `TIMESTAMPTZ(3)` | NOT NULL                                                | Server sync timestamp (`Clock` port; persistence metadata)          |

- No `game_id` column: the variant follows from `level_id`, so storing it again could contradict `levels`.
- No `completed` column: a row exists only for a completed level.
- No variant-specific metric columns (`stars`, `moves`, `elapsed_seconds`, `score`): all numeric metrics live in `stats` (`JSONB`) and are validated against the variant's `VariantStatsConfig` in the domain, so adding a variant with new stat keys requires zero schema migrations (P-1, C-22, NFR-01).

**Saving a merge.** The sync use case loads the stored `PlayerProgress` aggregate, merges in the domain via `mergeWith(incoming, statsConfig)` and saves the aggregate in one transaction: an upsert of the `game_progress` row (updating `stats`, `achieved_at`, `updated_at`), or an upsert of each changed `level_progress` row. Because `SELECT … FOR UPDATE` locks zero rows on a user's first sync for a `(user_id, game_id)` (when no row exists yet), two devices syncing simultaneously for the first time could both read empty progress and race on insert or overwrite each other. To serialize every sync—including the first one—the `ProgressRepository` adapter first takes a transaction-scoped advisory lock:

```sql
SELECT pg_advisory_xact_lock(hashtext($1 || ':' || $2)); -- $1 = user_id::text, $2 = game_id
```

PostgreSQL holds the lock on the `(user_id, game_id)` key until the transaction commits or rolls back, so concurrent syncs for the same user and variant execute strictly in sequence and converge to the same merged state. Integration tests verify this lock: the PGlite suite (`AGENTS.md` §5, single connection) confirms that the lock statement runs inside the sync transaction without error, and a dedicated concurrent integration test against a multi-connection PostgreSQL instance runs two simultaneous first-sync transactions for the same `(userId, gameId)` to prove neither progress payload is lost or rejected on insert.

### 4.3 Leaderboard queries

No table stores ranks or totals; every leaderboard is computed from the progress tables at read time, so it can never disagree with the merged progress (FR-22, ADR-0008). Each query returns one page (`LIMIT :limit OFFSET :offset`) and each entry receives `Rank.at(page, index)` (`offset + index + 1`). `userId` breaks every remaining tie, so the order is total and pages do not overlap.

The `LeaderboardQuery` adapter reads the variant's `VariantStatsConfig` (loaded from seeded `games.stats_config` via `GameCatalog`) and expands its validated stat keys (`^[a-z][a-zA-Z0-9_]{0,31}$`) into JSONB integer extraction expressions (`(stats->>'<key>')::integer`). Stat keys never come from request input, so the generated SQL is injection-safe and free of variant-specific conditionals.

**RANK-1, endless global leaderboard** (`GET /leaderboards/{gameId}`, `ENDLESS`). Each `{ key, direction }` in `VariantStatsConfig.rankingOrder` becomes `(stats->>'<key>')::integer <direction> NULLS LAST`, followed by `achieved_at ASC, user_id ASC`. For `hexa-lines` and `hexa-merge` (`rankingOrder = [score DESC]`):

```sql
SELECT user_id, stats, achieved_at
FROM game_progress
WHERE game_id = :gameId
ORDER BY (stats->>'score')::integer DESC, achieved_at ASC, user_id ASC
LIMIT :limit OFFSET :offset;
```

**RANK-1 and RANK-2, level leaderboard** (`GET /leaderboards/{gameId}/levels/{levelId}`). RANK-2 holds by the primary key: one row per user and level. The adapter expands `VariantStatsConfig.rankingOrder` into the `ORDER BY` clause before `achieved_at ASC, user_id ASC`:

```sql
-- Expanded for hexa-fit (rankingOrder: stars DESC, moves ASC, seconds ASC);
-- for hexa-sort (rankingOrder: stars DESC, moves ASC) the seconds term is omitted
-- while stats still carries optional informative score (SCORE-1) in the response.
SELECT user_id, stats, achieved_at
FROM level_progress
WHERE level_id = :levelId
ORDER BY (stats->>'stars')::integer DESC,
         (stats->>'moves')::integer ASC,
         (stats->>'seconds')::integer ASC NULLS LAST,
         achieved_at ASC,
         user_id ASC
LIMIT :limit OFFSET :offset;
```

**RANK-3, level-based global leaderboard** (`GET /leaderboards/{gameId}`, `LEVELS`). `:levelIds` comes from `LevelCatalog` (§4.1). The adapter projects `COUNT(*)::integer AS levels_completed`, `SUM((stats->>'<key>')::integer)` for every key in `VariantStatsConfig.allowedStats`, and `MAX(achieved_at) AS achieved_at`, then orders by `VariantStatsConfig.globalRankingOrder` followed by `achieved_at ASC, user_id ASC`:

```sql
-- Expanded for hexa-fit (allowedStats: stars, moves, seconds;
-- globalRankingOrder: stars DESC, levelsCompleted DESC, moves ASC, seconds ASC):
SELECT user_id,
       COUNT(*)::integer                 AS levels_completed,
       SUM((stats->>'stars')::integer)   AS stat_stars,
       SUM((stats->>'moves')::integer)   AS stat_moves,
       SUM((stats->>'seconds')::integer) AS stat_seconds,
       MAX(achieved_at)                  AS achieved_at
FROM level_progress
WHERE level_id = ANY(:levelIds)
GROUP BY user_id
ORDER BY stat_stars DESC, levels_completed DESC, stat_moves ASC,
         stat_seconds ASC NULLS LAST, achieved_at ASC, user_id ASC
LIMIT :limit OFFSET :offset;
```

For `hexa-sort`, `allowedStats` projects `stat_stars`, `stat_moves`, and optional `stat_score` (the adapter omits any key whose `SUM(...)` is `NULL` from the returned `stats` map), while `globalRankingOrder` orders by `stat_stars DESC, levels_completed DESC, stat_moves ASC, achieved_at ASC, user_id ASC`, keeping `score` informative per SCORE-1. The usernames of the page come from `UsernameDirectory` (§4.1).

### 4.4 Indexes

Every index below has a query of §4.3 or a use case behind it; there are no speculative indexes. Primary keys and unique constraints are listed because they also serve queries.

| Index                                                                                                                                                                     | Kind                | Serves                                                                                                          | Why                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `games_pkey (game_id)`                                                                                                                                                    | PK                  | `FindGameUseCase`                                                                                               | Lookup by `gameId`.                                                                                                                                                                                                                                                                                                                                                                                           |
| `users_pkey (user_id)`                                                                                                                                                    | PK                  | `FindUsernamesUseCase` (`WHERE user_id = ANY(:ids)`)                                                            | At most 100 point lookups per page.                                                                                                                                                                                                                                                                                                                                                                           |
| `users_email_key (email)`                                                                                                                                                 | UNIQUE              | Sign-in; `EMAIL_TAKEN`                                                                                          | Lookup by the normalized email.                                                                                                                                                                                                                                                                                                                                                                               |
| `users_username_lower_key (lower(username))`                                                                                                                              | UNIQUE (expression) | `USERNAME_TAKEN`                                                                                                | Case-insensitive uniqueness.                                                                                                                                                                                                                                                                                                                                                                                  |
| `levels_pkey (level_id)`                                                                                                                                                  | PK                  | `GET`/`PUT /levels/{levelId}`, existence of a `LevelId`, FK of `level_progress`                                 | Point lookups.                                                                                                                                                                                                                                                                                                                                                                                                |
| `levels_game_id_number_key (game_id, number)`                                                                                                                             | UNIQUE              | `LEVEL_ALREADY_EXISTS`; `FindLevelIdsOfGameUseCase` and `GET /levels?gameId=` without cursor, in `number` order | Equality on `game_id`, rows already in `number` order.                                                                                                                                                                                                                                                                                                                                                        |
| `levels_game_id_unique_payload_key_key (game_id, unique_payload_key) WHERE unique_payload_key IS NOT NULL` | UNIQUE (partial) | `VALIDATION_ERROR` on a duplicate Hexa Sort seed (API-08) | One holder per key and variant; levels without a key are not indexed. |
| `levels_game_id_updated_at_idx (game_id, updated_at)`                                                                                                                     | B-tree              | `GET /levels?gameId=&updatedAfter=`                                                                             | Equality on `game_id`, range `updated_at >= :updatedAfter`; the few rows found are sorted by `number` in memory.                                                                                                                                                                                                                                                                                              |
| `levels_updated_at_idx (updated_at)`                                                                                                                                      | B-tree              | `GET /levels?updatedAfter=` without `gameId`                                                                    | Range scan over every variant; the composite index above cannot serve it because `game_id` is its leading column.                                                                                                                                                                                                                                                                                             |
| `game_progress_pkey (user_id, game_id)`                                                                                                                                   | PK                  | Load and upsert of one user's endless result in a sync                                                          | Point lookup.                                                                                                                                                                                                                                                                                                                                                                                                 |
| `game_progress_ranking_idx (game_id, ((stats->>'score')::integer) DESC, achieved_at ASC, user_id ASC)`                                                                    | B-tree (expression) | RANK-1 endless (`hexa-lines`, `hexa-merge`)                                                                     | Equality on `game_id` and the exact `ORDER BY` for score-ranked endless variants: PostgreSQL reads one page in index order with no sort. A future variant with a different primary key still uses the leading `game_id` prefix and can add a partial expression index without altering the table.                                                                                                              |
| `level_progress_pkey (user_id, level_id)`                                                                                                                                 | PK                  | Load and upsert of one user's results in a sync (`WHERE user_id = :u AND level_id = ANY(:levelIds)`); RANK-2    | Leading `user_id` finds all rows of one user.                                                                                                                                                                                                                                                                                                                                                                 |
| `level_progress_ranking_idx (level_id, ((stats->>'stars')::integer) DESC, ((stats->>'moves')::integer) ASC, ((stats->>'seconds')::integer) ASC NULLS LAST, achieved_at ASC, user_id ASC)` | B-tree (expression) | RANK-1 per level (`hexa-fit`, `hexa-sort`); the filter of RANK-3                                                | Equality on `level_id` and the exact `ORDER BY` of the built-in level leaderboards (`seconds` is NULL on all `hexa-sort` rows); for RANK-3 its leading `level_id` finds the rows of the variant's levels and avoids a full scan. Also serves the FK on `level_id`.                                                                                                                                            |
| —                                                                                                                                                                         | —                   | RANK-3 order                                                                                                    | No index can serve an `ORDER BY` over aggregates (`SUM`, `COUNT`, `MAX`). The query reads the rows of about 25 levels through `level_progress_ranking_idx`, groups them by user and sorts the groups: linear in the results of that variant. If the number of players ever made it slow, a materialized view refreshed after each sync is the next step; it is not added now because no requirement needs it. |

The FKs `game_progress.game_id` and `levels.game_id` need no extra index: `games` has four rows and is never deleted from.

### 4.5 Seed and migrations

- The schema is created only by Prisma migrations, also in the integration tests (ADR-0002, C-24a). Expression indexes, `DESC`/`NULLS LAST` columns and `CHECK` constraints are written in the migration SQL where the Prisma schema language cannot express them.
- The seed loads `games` (including `stats_config`), then the levels of `levels/` (a level is written only when the file's `version` is greater than the stored one, ADR-0004), then the ADMIN account from environment variables (ADR-0006), built with `UserAccount.createAdmin` and the same value objects and hasher as the API; an existing account is never changed, so the seed can run on every deploy. Without the seed a `level_progress` row would have no level to reference.

## 5. Entity-relationship diagram

Source: [`diagrams/er-diagram.puml`](diagrams/er-diagram.puml) (PlantUML) · Export: [`diagrams/er-diagram.png`](diagrams/er-diagram.png) (2x, 192 DPI).

![HexaBlock Suite API — PostgreSQL data model](diagrams/er-diagram.png)

| Relationship                | Cardinality | Meaning                                                           |
| --------------------------- | ----------- | ----------------------------------------------------------------- |
| `games` → `levels`          | 1 to 0..\*  | A level-based variant has its levels; an endless one has none.    |
| `games` → `game_progress`   | 1 to 0..\*  | Best endless results of the users of an endless variant.          |
| `users` → `game_progress`   | 1 to 0..\*  | At most one row per endless variant.                              |
| `users` → `level_progress`  | 1 to 0..\*  | At most one row per level.                                        |
| `levels` → `level_progress` | 1 to 0..\*  | Best results of the users on a level.                             |

## References

- Martin, R. C. (2017). _Clean Architecture_. Prentice Hall. Ch. 20 (Business Rules) and ch. 22 (The Clean Architecture).
- Esposito, D. (2024). _Clean Architecture with .NET_. Microsoft Press. Ch. 2 (strategic and tactical design) and ch. 6 (entities, value objects, aggregates and the anemic model).
- PostgreSQL documentation: _Indexes and ORDER BY_, _Indexes on Expressions_, _Advisory Locks_.
