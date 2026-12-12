# ADR-0006: Only an ADMIN creates or changes levels

- **Status:** Accepted
- **Date:** 2026-11-25
- **Proposed by:** Eduard Velasco
- **Deciders:** Eduard Velasco, Ali Dahouk, Valentina Maza
- **Requirements:** C-08, FR-14, FR-20, FR-23, NFR-06

## Context

FR-23 asks the API to return and update the level definitions. Players read levels, and the app downloads the new or changed ones on sync (FR-14). The assignment does not specify which role may create or update levels. If any signed-in player could create or modify a level, a player could publish unsolvable puzzles, break existing levels for everyone, or distort per-level leaderboards. Restricting writes to `ADMIN` accounts preserves level integrity, solvability, and leaderboard fairness.

## Decision

- Any client reads the levels, signed in or not.
- Only a user with the **ADMIN** role creates (`POST /api/v1/levels`) or changes (`PUT /api/v1/levels/{levelId}`) a level. The role is a claim of the JWT the API issues (FR-20); the server assigns it, never the request body (NFR-06d).
- `POST` and `PUT` are protected by the **authorization aspect**: a decorator around the use cases that checks the `ADMIN` role before delegating to the use case (C-08, ADR-0003). The use cases themselves do not check roles; unauthenticated requests fail with `401` and non-ADMIN requests fail with `403`.
- There is no screen to edit levels. An ADMIN changes a level by sending the same document as its file in `levels/` (ADR-0004), with a `version` strictly greater than the stored one; updates with an equal or lower `version` are rejected with `409`, protecting synced clients from regressions or silent overwrites.
- The first ADMIN account is created at start-up from environment variables, so no credential is ever in the repository (NFR-06e).

## Alternatives considered

| Option | Why not |
|---|---|
| Any signed-in user changes levels | One user could break a level or the per-level leaderboard for everyone. |
| No endpoint to change levels, only the files | FR-23 asks the API to update levels, and FR-14 needs levels to change without an app update. |
| An editing screen in the app | No requirement asks for it, and it would add screens and tests outside the scope. |
| An ADMIN account in a migration or a seed file | The password would be in the repository. |

## Consequences

- The authorization aspect is the first aspect the API needs, and the README's AOP section documents it.
- The integration tests cover a `PUT` by a player (403), by an ADMIN (200) and without a token (401).
- **Known limit (audit API-31):** the role is read from the token, which lives 7 days (ADR-0008). If an `ADMIN` account lost its role, the old token would keep working until it expires. The API has no endpoint that changes a role, and the only `ADMIN` is created at start-up, so a role changes only by editing the database by hand. The team accepts this limit and does not read the role from the repository in the authorization aspect: that would couple the aspect to the accounts module and add a query to every call for a case no feature produces. If an endpoint that changes roles appears, this ADR must be revised first (shorter tokens, or a role check against the repository for `ADMIN` operations).
