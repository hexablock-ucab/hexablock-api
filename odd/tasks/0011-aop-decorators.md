# 0011 — Pure TypeScript AOP decorators over `IUseCase<TInput, TOutput>`

- **Status:** In review — ready for PR on `feat/aop-decorators`
- **Owner:** Ali Dahouk
- **Branch / PR:** `feat/aop-decorators`
- **Requirements:** C-05, C-06, C-08, C-13, C-22, C-23, NFR-02, NFR-03, NFR-06
- **ADRs:** 0002 (NestJS, TypeScript), 0003 (Clean Architecture modules & layers, aspects as use-case decorators), 0006 (ADMIN-only level changes enforced by the authorization aspect)

## Objective

Provide the three framework-free AOP decorators over `IUseCase<TInput, TOutput>` (role authorization, exception translation with retry, and sensitive-data-safe logging), their composition helper, and the NestJS logger adapter wired in `SharedModule`, covered by unit tests above the 90% coverage gate.

## Problem

Business use cases across `accounts`, `progress`, and `levels` require cross-cutting authorization (ADR-0006), transient-error resilience with safe domain error translation, and structured execution logging without leaking credentials or coupling layer 2 (`application/`) to NestJS or external AOP libraries (C-05, C-08, NFR-03, NFR-06).

## Scope

- In scope: `UseCaseLogger` port (`src/shared/application/ports/use-case-logger.ts`); pure TypeScript decorators `AuthorizingUseCaseDecorator`, `ResilientUseCaseDecorator`, `LoggingUseCaseDecorator`, recursive sensitive-data redaction, aspect `DomainError` subclasses (`UnauthorizedError`, `ForbiddenError`, `UnexpectedError`), and `decorateUseCase(...)` in `src/shared/application/decorators/`; `NestUseCaseLogger` adapter in `src/shared/interface-adapters/logging/`; `USE_CASE_LOGGER` token and `SharedModule` registration; `INTERNAL_ERROR` mapping in `GlobalExceptionFilter`; unit tests and Testing APIs in `test/unit/shared/` and `test/support/`; `README.md` AOP and Design Patterns updates; `AI_USAGE.md` entry.
- Out of scope: Prisma/PostgreSQL persistence, JWT verification guard, and business modules (`accounts`, `progress`, `levels`).

## Specs

- **S1** (C-05, C-08, NFR-03): All three decorators and `decorateUseCase(...)` live in `src/shared/application/decorators/` with zero imports of `@nestjs/*`, `express`, Prisma, or external AOP libraries, and `node tool/check-architecture.mjs` passes.
- **S2** (C-08, ADR-0006, NFR-06): Given `AuthorizingUseCaseDecorator`, when an actor is missing or blank then it throws `DomainError` with code `'UNAUTHORIZED'` without invoking the inner use case; when the actor's role is not allowed then it throws `DomainError` with code `'FORBIDDEN'`; when allowed (via default `AuthorizedInput` or custom extractor) then it delegates to `inner.execute(input)`.
- **S3** (C-08, NFR-06): Given `ResilientUseCaseDecorator`, when the inner use case throws a `DomainError` then it is rethrown unaltered without retrying; when a retryable transient failure occurs it retries up to `maxAttempts`; when retries are exhausted or the error is non-retryable it applies `translateError` or falls back to a generic `DomainError` (`'INTERNAL_ERROR'`) without leaking stack traces or internal messages.
- **S4** (C-08, NFR-03, NFR-06): Given `LoggingUseCaseDecorator`, when executing a use case it measures duration via the injected `Clock` port, logs use-case name, duration in ms, and outcome (`logSuccess` or `logFailure` with error code) through `UseCaseLogger`, and recursively redacts sensitive keys (`password`, `passwordHash`, `token`, `accessToken`, `refreshToken`, `authorization`, `secret`, `cookie`, etc.) as well as `Bearer` tokens, circular references, and unexpected error messages.
- **S5** (C-08): Given `decorateUseCase(...)`, when wrapping a use case it stacks `Logging -> Resilience -> Authorization -> UseCase` (omitting authorization for public use cases), so unauthorized/forbidden calls are logged without retries and transient recoveries produce a single success log.
- **S6** (C-05, NFR-02): `NestUseCaseLogger` implements `UseCaseLogger` in `src/shared/interface-adapters/logging/` using `@nestjs/common` `Logger` and is registered/exported via `USE_CASE_LOGGER` in `SharedModule` without breaking e2e tests.
- **S7** (C-13, C-23): All unit tests use Testing APIs, AAA blocks, and `should_<result>_when_<condition>` names, with line coverage >= 90% in `src/shared/domain` and `src/shared/application`, and all repository quality gates pass.

## Allowed edit surfaces

- `src/shared/application/ports/use-case-logger.ts`
- `src/shared/application/decorators/**`
- `src/shared/interface-adapters/logging/**`
- `src/shared/interface-adapters/tokens.ts`
- `src/shared/interface-adapters/http/global-exception.filter.ts`
- `src/shared/frameworks/shared.module.ts`
- `test/support/**`
- `test/unit/shared/**`
- `README.md` (*Design Patterns*, *AOP*)
- `odd/tasks/0011-aop-decorators.md`
- `AI_USAGE.md`

## Tasks

- [x] **T1** (S1, S4) Define `UseCaseLogger` port and aspect `DomainError` subclasses (`UnauthorizedError`, `ForbiddenError`, `UnexpectedError`).
- [x] **T2** (S1, S2, S3, S4, S5) Implement `AuthorizingUseCaseDecorator`, `ResilientUseCaseDecorator`, `LoggingUseCaseDecorator`, recursive sensitive-data redaction, and `decorateUseCase(...)`.
- [x] **T3** (S6) Implement `NestUseCaseLogger`, add `USE_CASE_LOGGER` token, register it in `SharedModule`, and map `INTERNAL_ERROR` to HTTP 500 in `GlobalExceptionFilter`.
- [x] **T4** (S7) Add hand-written fakes (`RecordingUseCaseLogger`, `SteppingClock`), Testing APIs, and unit tests covering all decorator paths and composition.
- [x] **T5** Update `README.md` (*Design Patterns*, *AOP*) and add `AI_USAGE.md` entry.

## Verification

Commands, run exactly as written:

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
| S1 | All decorators and `UseCaseLogger` live in `src/shared/application/` with zero framework/AOP imports; `node tool/check-architecture.mjs` → `Architecture rules OK (4 of 5 rules applied; the rest wait for their folders).` | PASS |
| S2 | `test/unit/shared/authorizing-use-case.decorator.spec.ts` (9 tests) verifies allowed roles, custom actor extractor, missing/null/blank/malformed actors (`UNAUTHORIZED`), and disallowed/empty roles (`FORBIDDEN`). | PASS |
| S3 | `test/unit/shared/resilient-use-case.decorator.spec.ts` (8 tests) verifies pass-through of `DomainError` without retry, transient retry recovery, translation after exhausted retries, non-retryable translation, generic `INTERNAL_ERROR` fallback without detail leaks, and `maxAttempts < 1` guard. | PASS |
| S4 | `test/unit/shared/logging-use-case.decorator.spec.ts` (8 tests) verifies `Clock`-based duration, success/failure logging with error codes, recursive redaction of `password`, `passwordHash`, `token`, `accessToken`, `refreshToken`, `authorization`, `secret`, `cookie`, `api_key`, `Bearer` strings, collections, circular refs, and non-leaking unexpected error logging. | PASS |
| S5 | `test/unit/shared/decorate-use-case.spec.ts` (5 tests) verifies `Logging -> Resilience -> Authorization -> UseCase` ordering, zero retries on `UNAUTHORIZED`/`FORBIDDEN`, single log on transient recovery, translated error logging, and public use cases without authorization. | PASS |
| S6 | `NestUseCaseLogger` registered via `USE_CASE_LOGGER` in `SharedModule`; `test/unit/shared/nest-use-case-logger.spec.ts` (3 tests), `test/unit/shared/global-exception.filter.spec.ts` (5 tests), and `npm run test:e2e` (4 tests) all pass. | PASS |
| S7 | `npm test -- --coverage` (40/40 unit tests), `node tool/check-coverage.mjs` (`src/shared/domain` 100.0%, `src/shared/application` 100.0%), `node tool/check-test-names.mjs` (44 tests OK), `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run build`, `npm run check:openapi` all pass. | PASS |

## Open questions

- None. Business modules (`accounts`, `progress`, `levels`) will compose their use cases with `decorateUseCase(...)` in their respective `frameworks/` modules.

## Next step

Open the pull request from `feat/aop-decorators` into `main` and wire `decorateUseCase(...)` into the upcoming `accounts`, `progress`, and `levels` modules.

## Log

- 2026-12-03 — Ali Dahouk with Antigravity (Gemini 4 Neon): implemented the three pure TypeScript AOP decorators (`AuthorizingUseCaseDecorator`, `ResilientUseCaseDecorator`, `LoggingUseCaseDecorator`), recursive sensitive-data redaction, `decorateUseCase(...)`, `UseCaseLogger` port, `NestUseCaseLogger` adapter in `SharedModule`, Testing APIs and 34 new unit tests (40 unit + 4 e2e total), updated `README.md` and `AI_USAGE.md`, and verified all quality gates.
