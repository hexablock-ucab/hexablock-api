# 0013 — `accounts` module (Clean Architecture, Argon2id, JWT, `JwtAuthGuard`, and Prisma persistence)

- **Status:** In review — ready for PR on `feat/accounts`
- **Owner:** Ali Dahouk
- **Branch / PR:** `feat/accounts`
- **Requirements:** C-05, C-08, C-13, C-22, C-23, C-24, C-29, C-31, C-32, FR-20, FR-22, FR-23, FR-25, NFR-02, NFR-03, NFR-06
- **ADRs:** 0002 (NestJS, PostgreSQL, Prisma, Argon2id), 0003 (Clean Architecture modules & layers, `index.ts` module boundary), 0006 (server-assigned roles, ADMIN-only level changes, zero committed secrets), 0009 (value objects and one repository per aggregate root)

## Objective

Implement the full `accounts` module (`src/modules/accounts/`) across all four Clean Architecture layers, together with the shared `UserId` value object (`src/shared/domain/user-id.ts`), registration (`POST /api/v1/auth/register`), sign-in (`POST /api/v1/auth/login`), batch username lookup (`FindUsernamesUseCase`), Argon2id password hashing, HS256 Bearer JWT issuance/verification, exported `JwtAuthGuard`, AOP use-case decoration (`decorateUseCase`), Prisma persistence with PostgreSQL unique-constraint mapping, and full unit, PGlite integration, and HTTP e2e test suites.

## Problem

After establishing the Prisma/PostgreSQL persistence layer (task 0010) and pure TypeScript AOP decorators (task 0011), the API still lacked user registration, authentication, JWT issuance/verification, an exported authentication guard for protected routes, and the batch username query required by leaderboards (`progress`).

## Scope

- In scope: `UserId` (`src/shared/domain/user-id.ts`); `accounts` domain layer (`Email`, `Username`, `PlainPassword`, `PasswordHash`, `Role`, `UserAccount`, domain errors); `accounts` application ports (`UserRepository`, `PasswordHasher`, `TokenIssuer`, `TokenVerifier`, `IdGenerator`) and use cases (`RegisterUseCase`, `SignInUseCase`, `FindUsernamesUseCase`); `accounts` interface adapters (`AuthController`, strict DTO boundary parsers rejecting unknown fields, `JwtAuthGuard`, DI tokens); `accounts` framework adapters (`PrismaUserRepository`, `Argon2PasswordHasher`, `JwtTokenIssuer`, `UuidIdGenerator`, `loadJwtConfig`, `AccountsModule`); public module entry (`src/modules/accounts/index.ts`) and `AppModule` registration; `.env.example` JWT variables (`JWT_SECRET=`, `JWT_EXPIRES_IN=604800`); unit tests with Testing APIs, Object Mother, and fakes (`test/unit/shared/user-id.spec.ts`, `test/unit/accounts/*.spec.ts`); PGlite integration + HTTP e2e suite (`test/e2e/accounts.e2e-spec.ts`); `odd/tasks/0013-accounts-module.md` and `AI_USAGE.md`.
- Out of scope: `GameId`/`LevelId` (handled on `feat/levels`), `levels` and `progress` modules, refresh tokens (7-day Bearer JWT per `docs/openapi.yaml` and ADR-0008).

## Specs

- **S1** (C-32, FR-20, FR-22): `src/shared/domain/user-id.ts` provides an immutable, setter-free UUID `UserId` value object (normalized to lowercase, `equals`, `compareTo`) with >= 90% line coverage.
- **S2** (C-05, C-32, FR-20, NFR-06): `src/modules/accounts/domain/` implements `Email` (trimmed, lowercased, <= 254 chars), `Username` (`^[A-Za-z0-9_]{3,30}$`, preserves display case, case-insensitive `equals`/`normalized()`), `PlainPassword` (12–128 chars, no composition rules, redacted serialization), `PasswordHash` (non-empty `$argon2id$` hash, redacted serialization), `Role` (`PLAYER` | `ADMIN`, `canChangeLevels()`), `UserAccount` (`static register` always assigns `PLAYER`, `static createAdmin`, `static restore`, `isAdmin()`, read-only getters, no setters), and `DomainError` subclasses (`AccountValidationError`, `EmailTakenError`, `UsernameTakenError`, `InvalidCredentialsError`), with zero framework/I/O imports.
- **S3** (C-05, C-08, FR-20, FR-22, NFR-06): `RegisterUseCase`, `SignInUseCase`, and `FindUsernamesUseCase` implement `IUseCase<TInput, TOutput>` using application ports only, are wrapped with `decorateUseCase(...)` in `AccountsModule` without logging passwords or access tokens, and `SignInUseCase` throws the exact same `InvalidCredentialsError` (`INVALID_CREDENTIALS`) whether the email is unknown or the password is wrong.
- **S4** (ADR-0002, ADR-0003, ADR-0006, FR-20, FR-25): `PrismaUserRepository` maps PostgreSQL unique violations (`users_email_key` -> `EmailTakenError`, `users_username_lower_key` -> `UsernameTakenError`), `Argon2PasswordHasher` hashes/verifies with `argon2id`, `JwtTokenIssuer` signs/verifies HS256 JWTs (`sub`, `role`, `iat`, `exp`) using `Clock` and `JWT_SECRET`/`JWT_EXPIRES_IN` with zero hardcoded fallback secrets, `JwtAuthGuard` attaches `request.user = { userId, role }` or throws `UnauthorizedError` (`401 UNAUTHORIZED`), `AuthController` exposes `POST /api/v1/auth/register` (`201`) and `POST /api/v1/auth/login` (`200`) aligned with `docs/openapi.yaml` (rejecting unknown fields such as `role` with `400 VALIDATION_ERROR`), and `src/modules/accounts/index.ts` exports only the public module API.
- **S5** (C-13, C-23, C-24): Unit tests (Testing API + Object Mother + fakes, AAA, `should_<result>_when_<condition>`) reach >= 90% line coverage in `src/shared/domain`, `src/modules/*/domain`, and `src/modules/*/application`; PGlite integration + HTTP e2e tests cover registration, duplicate email (`409`), duplicate username in different case (`409`), login (`200` and `401`), `JwtAuthGuard` (valid, missing, malformed, expired), repository unique-constraint mapping, and `FindUsernamesUseCase`; all repository quality gates pass.

## Allowed edit surfaces

- `src/shared/domain/user-id.ts`
- `src/modules/accounts/**`
- `src/app.module.ts`
- `test/support/accounts/**`
- `test/unit/shared/user-id.spec.ts`
- `test/unit/accounts/**`
- `test/e2e/accounts.e2e-spec.ts`
- `package.json`, `package-lock.json` (`jsonwebtoken`, `@types/jsonwebtoken`)
- `.env.example`
- `odd/tasks/0013-accounts-module.md`, `AI_USAGE.md`

## Tasks

- [x] **T1** (S1, S2) Implement `UserId` (`src/shared/domain/user-id.ts`) and `src/modules/accounts/domain/` value objects, `UserAccount`, and errors.
- [x] **T2** (S3) Implement application ports and `RegisterUseCase`, `SignInUseCase`, and `FindUsernamesUseCase` in `src/modules/accounts/application/`.
- [x] **T3** (S4) Install `jsonwebtoken` + `@types/jsonwebtoken`; implement `AuthController`, strict DTO parsers, `JwtAuthGuard`, `PrismaUserRepository`, `Argon2PasswordHasher`, `JwtTokenIssuer`, `UuidIdGenerator`, `loadJwtConfig`, `AccountsModule` (with `decorateUseCase`), `src/modules/accounts/index.ts`, `AppModule` wiring, and `.env.example`.
- [x] **T4** (S5) Add fakes, `UserAccountMother`, Testing APIs, unit tests (`test/unit/shared/user-id.spec.ts`, `test/unit/accounts/*.spec.ts`), and PGlite + HTTP e2e tests (`test/e2e/accounts.e2e-spec.ts`).
- [x] **T5** (S5) Create `odd/tasks/0013-accounts-module.md`, update `AI_USAGE.md`, and run every mandatory verification gate.

## Verification

Commands executed:

```bash
npm run lint -- --max-warnings=0
npm run format:check
npm run build
npm test -- --coverage
npm run test:e2e
npm run check:openapi
node tool/check-architecture.mjs
node tool/check-test-names.mjs
node tool/check-coverage.mjs
```

| Spec | Evidence | Verdict |
|---|---|---|
| S1 | `test/unit/shared/user-id.spec.ts` (6 tests); `src/shared/domain` line coverage 100.0%. | PASS |
| S2 | `test/unit/accounts/user-account.spec.ts` (20 tests covering `Email`, `Username`, `PlainPassword` 12–128 chars, `PasswordHash`, `Role`, `UserAccount`); `src/modules/*/domain` line coverage 99.0%; `node tool/check-architecture.mjs` passes all 5 rules. | PASS |
| S3 | `test/unit/accounts/register.use-case.spec.ts` (6 tests), `sign-in.use-case.spec.ts` (6 tests), `find-usernames.use-case.spec.ts` (3 tests); `src/modules/*/application` line coverage 97.3%; logging tests confirm passwords and access tokens are never logged. | PASS |
| S4 | `test/unit/accounts/jwt-auth.guard.spec.ts` (11 tests) and `test/e2e/accounts.e2e-spec.ts` (15 tests on PGlite) verify `POST /api/v1/auth/register` (`201`, `400`, `409`), `POST /api/v1/auth/login` (`200`, `401`), `JwtAuthGuard` (`200`, `401` missing/malformed/expired), direct `PrismaUserRepository` constraint mapping (`users_email_key`, `users_username_lower_key`), and `FindUsernamesUseCase`. | PASS |
| S5 | `lint --max-warnings=0`, `format:check`, `build`, `npm test -- --coverage` (15 suites, 97 tests), `npm run test:e2e` (3 suites, 26 tests), `check:openapi`, `check-architecture.mjs` (5/5 rules), `check-test-names.mjs` (123 tests), and `check-coverage.mjs` all pass. | PASS |

## Open questions

- None. Upcoming `progress` and `levels` modules will import `AccountsModule`, `JwtAuthGuard`, and `FIND_USERNAMES_USE_CASE` exclusively through `src/modules/accounts/index.ts`.

## Next step

Commit changes on `feat/accounts`, open the pull request into `main`, and verify CI passes on GitHub Actions.

## Log

- 2026-12-04 — Ali Dahouk with Antigravity (Gemini 4 Neon): implemented shared `UserId` and the four-layer `accounts` module (`domain`, `application`, `interface-adapters`, `frameworks`, public `index.ts`), Argon2id password hashing, HS256 JWT issuance/verification (`jsonwebtoken`) with `JWT_SECRET`/`JWT_EXPIRES_IN` configuration and zero hardcoded secrets, exported `JwtAuthGuard`, AOP-decorated use cases, `PrismaUserRepository` with PostgreSQL unique-constraint mapping, `.env.example`, unit/integration/e2e tests on PGlite, and verified all quality gates.
