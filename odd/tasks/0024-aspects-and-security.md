# 0024 — Aspects and security hardening (API-09, API-27 to API-32)

- **Status:** Verifying
- **Owner:** Eduard Velasco
- **Branch / PR:** `feat/aspects-and-security`
- **Requirements:** C-08, FR-20, FR-25, FR-25a, NFR-06, NFR-06a
- **ADRs:** 0002 (Argon2id), 0006 (ADMIN-only level changes), 0003 (layers)
- **Audit:** `hexablock-workspace/docs/auditoria/2026-12-09-auditoria-api.md` (task 4, §8)

## Objective

The logging aspect records the input, the authentication endpoints resist guessing and timing attacks, the error filter only returns codes of the contract, and the secrets and hashing parameters are explicit and checked at start-up.

## Problem

1. API-09: `LoggingUseCaseDecorator` logs only the outcome; §3.5 asks for input, output and duration.
2. API-27: no attempt limit on `/auth/login` and `/auth/register`; sign-in takes about 2 s for a registered email and 0.8 s for an unknown one.
3. API-28/29: `413` and `429` leave the filter with `INTERNAL_ERROR`; an unknown domain code becomes `400`; a malformed JSON body leaks the parser message.
4. API-30: `JWT_SECRET` is optional and has no minimum length.
5. API-31: the role lives 7 days inside the token.
6. API-32: the Argon2id parameters are the library defaults.

## Scope

- In scope: the logging aspect and its port, the sign-in use case and the `PasswordHasher` port, the throttling of `/auth/*`, `global-exception.filter.ts`, `loadJwtConfig`, the Argon2id adapter, ADR-0002 and ADR-0006, the `.env.example` and README variable tables, `docs/openapi.yaml` only for the new error codes and the `429`/`413` responses, the class model.
- Out of scope: levels, seed, the rest of the README (other sessions).

## Specs

- **S1** (C-08): Given a decorated use case, when it runs, then `use_case.started` is logged first with the redacted input metadata; a password in the input never appears.
- **S2** (NFR-06): Given an unknown email, when sign-in runs, then the password is verified against a decoy hash through the `PasswordHasher` port.
- **S3** (NFR-06): Given more attempts than the limit per IP or per email in the window, when a client calls `/auth/login` or `/auth/register`, then it gets `429` with code `TOO_MANY_REQUESTS` in the error envelope. The limits come from environment variables with defaults.
- **S4** (FR-25a): The filter returns `PAYLOAD_TOO_LARGE` for `413`, `TOO_MANY_REQUESTS` for `429`, `500` for a domain error with an unknown code, and the fixed message `Malformed JSON body` for broken JSON. Every code is in the contract enum.
- **S5** (NFR-06): `loadJwtConfig` throws at start if `JWT_SECRET` is missing or shorter than 32 bytes.
- **S6** (NFR-06a): The Argon2id adapter writes explicit OWASP parameters; hashes with other parameters still verify.
- **S7** (ADR-0006): ADR-0006 states the role-in-token limit.

## Allowed edit surfaces

`src/shared/application/decorators`, `src/shared/application/ports/use-case-logger.ts`, `src/shared/interface-adapters`, `src/shared/frameworks/http`, `src/modules/accounts`, `test/` (not `test/support/pglite-database.ts`: the Windows `prisma.cmd` fix belongs to task 3), `docs/adr/0002-*.md`, `docs/adr/0006-*.md`, `docs/openapi.yaml` (error codes and `429`/`413` only), `docs/diagrams/`, `.env.example`, README variable table, `.github/workflows/ci.yml` (secret length only), `package.json`, `package-lock.json`, `odd/tasks/0024-*.md`, `AI_USAGE.md`.

## Tasks

- [x] **T1** (S1) API-09 red `56bb565`, green `94df897`.
- [x] **T2** (S2) decoy hash: red commit then green commit.
- [x] **T3** (S3) throttling of `/auth/*` (red e2e `429`, then green).
- [x] **T4** (S4) filter codes and fixed JSON message.
- [x] **T5** (S5) `JWT_SECRET` check, `.env.example`, README, CI.
- [x] **T6** (S6) Argon2id parameters and ADR-0002.
- [x] **T7** (S7) ADR-0006 note.
- [x] **T8** `log-ai-usage` entry, checks, PR.

## Verification

```bash
npm run lint
npm run format:check
npm run build
npm test
npm run test:e2e
node tool/check-architecture.mjs
node tool/check-test-names.mjs
node tool/class-model/generate.mjs --check && node tool/class-model/check-code.mjs
```

| Spec | Evidence | Verdict |
|---|---|---|
| S1 | red `56bb565` (2 tests failed), green `94df897` | PASS |
| S2 | red `bae0e36`, green `2b325e9` | PASS |
| S3 | red `f5ac685` (3 of 4 e2e failed), green `0bad057` | PASS |
| S4 | red `db0d1f1` (4 unit + 2 e2e failed), green `0c6da25` | PASS |
| S5 | red `db6642d` (2 failed), green `aa80057` | PASS |
| S6 | red `4087d5a` (1 failed), green `4d6466f` | PASS |
| S7 | ADR-0006 amended in `e1e3dc4`; no code | PASS |

## Open questions

- Render sits behind a proxy: `TRUST_PROXY_HOPS` (default 1) feeds Express `trust proxy`; the real hop count on Render is unconfirmed.
- The older password hashes keep the library parameters, so the decoy equalizes time only for accounts made after this change (ADR-0002). A rehash on sign-in is a follow-up.
- Known pending, decided for later: rehash on sign-in of the hashes made with the old Argon2 parameters (needs `needsRehash`, a port operation and a repository update).
- `.env.example` could not be edited from this session (denied by the tool permissions): it needs the `AUTH_RATE_LIMIT_*`, `TRUST_PROXY_HOPS` lines and the 32-byte note on `JWT_SECRET`.
- `npm run check:openapi` fails on Windows with `schema ... already exists` for the levels schema, also on `origin/main` (not caused by this change).

## Next step

Eduard reviews the PR; Ali checks the production secret length before the merge.

## Log

- 2026-12-11 — Eduard Velasco (request, verbatim from the prompt file `4-api-aspectos-y-seguridad.md`): "Tarea 4 de la api: aspectos y seguridad (API-09, 27 a 32)… un commit rojo y uno verde por punto." Points 1 to 6 as listed in the audit, §8 task 4.
- Red phase of API-09: `RecordingUseCaseLogger.startLogs` and two decorator tests failed because the decorator never called `logStart`.
- The proxy setting (`TRUST_PROXY_HOPS`) was written with its unit test in one commit (`e1e3dc4`), not red first.
- Red phase of API-27 (decoy): `should_verify_the_password_against_a_decoy_hash_when_email_is_unknown` failed because sign-in returned before touching the hasher.
