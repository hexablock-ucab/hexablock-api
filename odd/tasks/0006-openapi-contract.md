# 0006 — OpenAPI 3.1 contract and CI validator (D5)

- **Status:** Verifying
- **Owner:** Ali Dahouk
- **Branch / PR:** `docs/openapi-contract` · #25
- **Requirements:** C-08, C-13, C-22, C-26, C-33, FR-12, FR-13, FR-14, FR-20, FR-21, FR-22, FR-23, FR-24, FR-25, NFR-02, NFR-06
- **ADRs:** ADR-0002, ADR-0003, ADR-0004, ADR-0005, ADR-0006

## Objective

Publish the complete OpenAPI 3.1 contract (`docs/openapi.yaml`) for the HexaBlock Suite REST API and enforce its validity in CI so the backend and mobile client can develop against one verified contract.

## Problem

ADR-0004 commits the project to a contract-first API where `docs/openapi.yaml` is written before any controller or NestJS code exists, and where another team's client can integrate from the contract alone. Today `docs/openapi.yaml` does not exist, key contract details deferred to D5 (response envelopes, error codes, username rules, JWT claims and TTL, pagination, `updatedAfter` cursor and clock skew margin) are not yet fixed, and CI does not validate an OpenAPI document.

## Scope

- In scope:
  - Complete OpenAPI 3.1.0 specification in `docs/openapi.yaml` under base path `/api/v1`, covering Auth, Progress sync, Leaderboards (global and per-level with RANK-1..RANK-3) and Levels (public read, ADMIN-only create/update with `409` version check).
  - Reference `docs/schemas/level.schema.json` via `$ref` as the single source of truth for level documents.
  - Consistent success and error envelopes (FR-25) and closed error code catalog.
  - At least one request and response example (success and error) per operation.
  - Automated OpenAPI linting with `@redocly/cli` (`redocly.yaml`, `npm run check:openapi`, and CI step in `.github/workflows/ci.yml`).
  - AI usage log entry in `AI_USAGE.md`.
- Out of scope:
  - NestJS scaffolding, `src/` implementation, Prisma schema, controllers or e2e tests (handled in later tasks).
  - Changes to `docs/schemas/level.schema.json` or `levels/`.

## Contract decisions fixed in D5

1. **Response envelopes (FR-25a, FR-25b):**
   - Success (`200`, `201`): `{ "success": true, "data": ..., "meta": { "timestamp": "<ISO-8601 UTC>", "pagination"?: { "limit", "offset", "total" } } }`, assembled by a global response interceptor in layer 3 (`shared/interface-adapters/`).
   - Error (`400`, `401`, `403`, `404`, `409`, `500`): `{ "success": false, "error": { "code", "message", "details": [{ "field", "issue" }] }, "meta": { "timestamp": "<ISO-8601 UTC>" } }`, assembled by one global exception filter in layer 3 (`shared/interface-adapters/`).
   - This is the team's documented equivalent to RFC 9457 (`AGENTS.md` §4).
2. **JWT access token (FR-20, ADR-0006, NFR-06d):**
   - Bearer JWT signed with a server secret loaded from environment variables (never in code, NFR-06e).
   - Claims: `sub` (user UUID), `role` (`"PLAYER"` | `"ADMIN"`), `iat`, `exp`.
   - TTL: 7 days (`604800` seconds, configurable via environment variable) with no refresh token endpoint. Rationale: HexaBlock Suite is an offline-first mobile puzzle game where accounts are optional (FR-11, FR-15); 7 days avoids daily sign-in friction across offline sessions without introducing refresh-token rotation or revocation state, while `401` prompts clean re-authentication without losing local progress.
   - Auth responses return `{ user, accessToken, tokenType: "Bearer", expiresIn }`.
3. **Account field rules (FR-20, NFR-06b, NFR-06c):**
   - `email`: valid email format, max 254 characters, normalized to lowercase before storage and comparison.
   - `username`: `^[A-Za-z0-9_]{3,30}$`, unique case-insensitively.
   - `password`: 12 to 128 characters, no composition rules (OWASP ASVS, NFR-06b).
   - `role`: server-assigned (`PLAYER` on registration; initial `ADMIN` from environment variables); unknown body fields (including `role`) are rejected (`additionalProperties: false`).
4. **Pagination:** `limit` integer `1..100` (default `50`), `offset` integer `>= 0` (default `0`), returned in `meta.pagination: { limit, offset, total }`.
5. **Error codes (`error.code`):**
   - `400`: `VALIDATION_ERROR`, `GAME_HAS_NO_LEVELS`
   - `401`: `UNAUTHORIZED`, `INVALID_CREDENTIALS`
   - `403`: `FORBIDDEN`
   - `404`: `GAME_NOT_FOUND`, `LEVEL_NOT_FOUND`
   - `409`: `EMAIL_TAKEN`, `USERNAME_TAKEN`, `LEVEL_ALREADY_EXISTS`, `LEVEL_VERSION_NOT_GREATER`
   - `500`: `INTERNAL_ERROR`
6. **Incremental level sync cursor (`updatedAfter`, FR-14):**
   - `GET /levels` returns `data.syncedAt`, a server UTC timestamp captured immediately before querying levels. Clients store it and pass it as `?updatedAfter=<syncedAt>` on the next sync. The API returns levels with `updatedAt >= updatedAfter`, ensuring no concurrent update is missed while any boundary duplicate is idempotently handled via `version`.
7. **Client clock skew margin (RANK-1):**
   - Client-reported timestamps (`highScoreAt`, `achievedAt`) more than 5 minutes (300 seconds) ahead of the server clock are rejected with `400 VALIDATION_ERROR`.

## Specs

- **S1** (FR-24, ADR-0004, NFR-06f): Given `docs/openapi.yaml`, when parsed as OpenAPI 3.1.0, then it declares base path `/api/v1`, an HTTPS production server, license metadata matching `LICENSE`, and documents that Swagger UI is served at `/api/docs`.
- **S2** (FR-25, ADR-0004): Given every endpoint in `docs/openapi.yaml`, when inspecting its `2xx` and error (`4xx`/`5xx`) responses, then every `2xx` response uses `{ success: true, data, meta }` and every error response uses `{ success: false, error: { code, message, details }, meta }` with `code` from the documented `ErrorCode` enum.
- **S3** (FR-20, NFR-06b, NFR-06c, NFR-06d): Given `POST /auth/register` and `POST /auth/login`, then registration accepts `{ email, username, password }` (`password` length 12..128 without composition rules, `username` `^[A-Za-z0-9_]{3,30}$`, `additionalProperties: false` so `role` cannot be sent), returns `201` with `{ user, accessToken, tokenType, expiresIn }` (and `400`, `409` for `EMAIL_TAKEN`/`USERNAME_TAKEN`), and login accepts `{ email, password }` returning `200` with the same auth payload (or `400`, `401` `INVALID_CREDENTIALS`).
- **S4** (FR-21, FR-12, C-22, ADR-0004): Given `GET /progress` and `PUT /progress/sync`, then both require Bearer JWT authentication, treat `gameId` as a generic data dimension (`ENDLESS` or `LEVELS`), document merge-only idempotent semantics (highest `highScore` with earliest `highScoreAt` on tie; union of completed levels keeping RANK-1 best result; no `completed` boolean), reject timestamps more than 5 minutes in the future with `400`, and return the merged `GameProgress`.
- **S5** (FR-22, FR-13, C-22, C-33): Given `GET /leaderboards/{gameId}`, then it is public, supports `limit` (`1..100`, default `50`) and `offset` (`>= 0`, default `0`) with `meta.pagination`, enforces RANK-2 (one entry per user), documents RANK-1 ordering for endless variants (`score` DESC, `achievedAt` ASC, `userId` ASC) and RANK-3 ordering for level-based variants (`totalStars` DESC, `levelsCompleted` DESC, `totalMoves` ASC, `totalSeconds` ASC for `hexa-fit`, `achievedAt` ASC, `userId` ASC), and documents `400` and `404` (`GAME_NOT_FOUND`).
- **S6** (FR-22, FR-13, C-22, C-33): Given `GET /leaderboards/{gameId}/levels/{levelId}`, then it is public, paginated, enforces RANK-1 and RANK-2 (`stars` DESC, `moves` ASC, `seconds` ASC for `hexa-fit`, `achievedAt` ASC, `userId` ASC), rejects endless variants with `400 GAME_HAS_NO_LEVELS`, and returns `404` for unknown games or levels.
- **S7** (FR-23, FR-14, ADR-0004): Given `GET /levels`, then it is public, accepts optional `gameId` and `updatedAfter` query parameters, returns `data.syncedAt` and `data.levels` referencing `./schemas/level.schema.json` directly via `$ref`, and rejects endless variants with `400 GAME_HAS_NO_LEVELS`.
- **S8** (FR-23, ADR-0004, ADR-0006, C-08, NFR-06d): Given `POST /levels` and `PUT /levels/{levelId}`, then both require Bearer JWT authentication with role `ADMIN` (`401` without valid token, `403` for `PLAYER`), reference `./schemas/level.schema.json`, document domain/geometric validation (`L1`, `L2`, `F1`–`F5`, `S1`, `S2`), document `409 LEVEL_ALREADY_EXISTS` on `POST`, and document `409 LEVEL_VERSION_NOT_GREATER` on `PUT` when `body.version <= stored.version` (the API never auto-computes `version`).
- **S9** (FR-24, C-26, ADR-0004): Given every operation in `docs/openapi.yaml`, then it includes at least one schema-valid request example (for operations with a request body) and schema-valid response examples (success and error).
- **S10** (C-13, C-26, FR-24): Given `redocly.yaml`, `package.json` (`check:openapi`) and `.github/workflows/ci.yml`, when running `npm run check:openapi`, then `@redocly/cli` validates OpenAPI 3.1 syntax, external `$ref` resolution (`level.schema.json`) and media-type examples with zero warnings and zero errors.

## Allowed edit surfaces

- `odd/tasks/0006-openapi-contract.md`
- `docs/openapi.yaml`
- `redocly.yaml`
- `package.json`
- `.github/workflows/ci.yml`
- `lefthook.yml`
- `README.md`
- `AI_USAGE.md`

## Tasks

- [x] **T1** (S1–S10) Create `odd/tasks/0006-openapi-contract.md` with D5 decisions and requirement-traced specs.
- [x] **T2** (S1–S9) Author `docs/openapi.yaml` (OpenAPI 3.1.0) referencing `docs/schemas/level.schema.json` with all operations, schemas, security and examples.
- [x] **T3** (S10) Configure `@redocly/cli` in `package.json`, `redocly.yaml` and `.github/workflows/ci.yml`.
- [x] **T4** Update `AI_USAGE.md` with the D5 entry citing `ers.md` and `das.md` reviewed on 2026-11-24.
- [x] **T5** Run `npm run check:openapi` and the `tool/` checks (`check-architecture.mjs`, `check-test-names.mjs`, `check-levels.mjs`) and record verdicts.

## Verification

Commands, run exactly as written:

```bash
npm run check:openapi
node tool/check-architecture.mjs
node tool/check-test-names.mjs
node tool/check-levels.mjs
```

| Spec | Evidence                                                                                                                                                                                                                        | Verdict |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| S1   | `docs/openapi.yaml` declares `openapi: 3.1.0`, `/api/v1` base path, HTTPS production server, MIT license URL, and `/api/docs` Swagger UI note; passes `redocly lint`.                                                           | PASS    |
| S2   | All 9 operations use `success: true` (`*ResponseEnvelope`) for `2xx` and `ErrorResponseEnvelope` with closed `ErrorCode` enum for `4xx`/`5xx`.                                                                                  | PASS    |
| S3   | `POST /auth/register` (`201`, `400`, `409`) and `POST /auth/login` (`200`, `400`, `401`) enforce email/username/password (`12..128` without composition rules), `additionalProperties: false`, and 7-day Bearer JWT issuance.   | PASS    |
| S4   | `GET /progress` and `PUT /progress/sync` require `bearerAuth`, use generic `gameId`/`progressMode`, document commutative/idempotent merge rules and 5-minute clock skew rejection.                                              | PASS    |
| S5   | `GET /leaderboards/{gameId}` is public, paginated (`limit` 1..100, `offset` >= 0, `meta.pagination`), documents RANK-1 (endless), RANK-2 (one entry per user) and RANK-3 (level-based) with `userId` ASC tie-breaker.           | PASS    |
| S6   | `GET /leaderboards/{gameId}/levels/{levelId}` is public, paginated, documents RANK-1 & RANK-2 for `hexa-fit`/`hexa-sort`, and documents `400 GAME_HAS_NO_LEVELS` and `404`.                                                     | PASS    |
| S7   | `GET /levels` is public, supports `gameId` and `updatedAfter`, returns `data.syncedAt` and `$ref: './schemas/level.schema.json'`, validated via Redocly external `$ref` resolution.                                             | PASS    |
| S8   | `POST /levels` and `PUT /levels/{levelId}` require `bearerAuth` (`ADMIN` role; `401`/`403`), `$ref` `level.schema.json`, document L1/L2/F1–F5/S1/S2 validation, `409 LEVEL_ALREADY_EXISTS` and `409 LEVEL_VERSION_NOT_GREATER`. | PASS    |
| S9   | Every operation includes schema-validated request (where applicable) and response (success + error) examples; `no-invalid-media-type-examples: error` passed with 0 errors.                                                     | PASS    |
| S10  | `@redocly/cli` `^2.84.0` installed, `npm run check:openapi` passed (0 errors, 0 warnings), `.github/workflows/ci.yml` runs `OpenAPI contract`, and `check-architecture`, `check-test-names`, `check-levels` all passed.         | PASS    |

## Open questions

- None. Contradictions between `ers.md`/`das.md` and `hexablock-api` were resolved in favor of `hexablock-api`, and the ERS response envelope was confirmed by Ali Dahouk on 2026-11-28.

## Next step

Open a pull request from `docs/openapi-contract` into `main` for team review before starting NestJS scaffolding (`0001-bootstrap-nestjs.md`) and domain model design (D4).

## Log

- 2026-11-28 13:53 — Ali Dahouk (prompt): "Vamos a trabajar en el repositorio `hexablock-api` sobre la rama `docs/openapi-contract`. Tarea: D5 — redactar `docs/openapi.yaml` completo, su tarea ODD y el validador OpenAPI en CI. ..."
- 2026-11-28 17:04 — Ali Dahouk (decision): Approved plan, selected the ERS response envelope for C1, authorized reading `AI_USAGE.md`, `docs/schemas/examples/*.json`, `LICENSE` and `hexablock-app/docs/game-rules.md`, and delegated the JWT TTL decision (3b) to fit the project (set to 7 days / 604800 s, no refresh token).
- 2026-11-28 17:13 — Antigravity (verification): `npm run check:openapi` passed with 0 errors and 0 warnings (`docs/openapi.yaml: validated in 63ms`); `node tool/check-architecture.mjs`, `node tool/check-test-names.mjs`, and `node tool/check-levels.mjs` all passed. All specs S1–S10 marked PASS.
- 2026-11-28 17:34 — Ali Dahouk (PR): Opened pull request #25 (`docs/openapi-contract` -> `main`).
- 2026-11-28 17:37 — Ali Dahouk (decision): Approved adding the `API Overview` table and contract links to `README.md` and the `pre-push` OpenAPI lint hook to `lefthook.yml`.
