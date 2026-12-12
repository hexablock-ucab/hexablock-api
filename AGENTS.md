# AGENTS.md — HexaBlock Suite (backend API)

Rules for every AI agent and every human that works in this repository.
`CLAUDE.md` imports this file. Other agents (Copilot, Gemini, Codex) read it directly.

## 1. What this repository is

The REST API of HexaBlock Suite, a mobile app with four puzzle games (Hexa Lines, Hexa Fit, Hexa Sort, Hexa Merge) built on one generic engine.
It is the semester project of _Desarrollo de Software_ (UCAB, 2026-2).

The API manages users, progress, scores and level definitions **for all games with one model**: `gameId` is a dimension of the data, never a reason to duplicate a module, a table or a use case.
A new game must need configuration only (a new `gameId` and, for level-based games, a new level-schema validator), never a new controller or table.

The game client lives in `hexablock-ucab/hexablock-app`. The contract between them is the OpenAPI document of this API (`docs/openapi.yaml`).
Another team's client must be able to use this API from that document alone.

## 2. Sources of truth

Read these before you design or change behavior. Do not rely on memory or summaries.

| File                   | Holds                                                                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/requirements.md` | Requirement catalog with stable IDs (`FR-`, `NFR-`, `C-`). Every change traces to one or more IDs. It is identical in both repositories. |
| `docs/adr/`            | Architecture Decision Records. An ADR in status _Accepted_ is a requirement.                                                             |
| `docs/openapi.yaml`    | The API contract.                                                                                                                        |
| `odd/tasks/`           | One document per substantial task: specs, tasks and log.                                                                                 |
| `README.md`            | The public face of the project and a deliverable of the assignment (§6.1).                                                               |
| `AI_USAGE.md`          | Mandatory log of AI usage, a deliverable of the assignment (§7.2).                                                                       |

### The assignment and the course readings

The assignment overrides every other source, and `docs/requirements.md` traces to it: read the section itself, not a summary. The course readings are cited by author and chapter, never copied into the repository, because the books are copyrighted. When the assignment is ambiguous, stop and tell the user; never resolve it silently.

## 3. Architecture rules (Clean Architecture)

> **Decision status.** The assignment fixes Clean Architecture and the Dependency Rule (C-05) and at least one aspect for a cross-cutting concern, required in this repository (C-08). The team accepted NestJS with TypeScript, PostgreSQL, Prisma and Argon2id (ADR-0002), the module-first layout below (ADR-0003), the contract-first model by `gameId` (ADR-0004) and ADMIN-only level changes (ADR-0006). All of these are binding.

Modules first, then layers (ADR-0003). Each module, and `src/shared/`, has four concentric layers. Source code dependencies point inward only (the Dependency Rule).

```
src/
├── main.ts, app.module.ts      # composition root
├── shared/                     # domain/, application/, interface-adapters/, frameworks/
└── modules/
    └── <accounts|progress|levels>/
        ├── index.ts            # the module's public entry: input ports, their types, guards
        └── domain/, application/, interface-adapters/, frameworks/
```

| Layer                      | Folder (in each module and in `shared/`)                                                                            | May import                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 1. Entities (domain)       | `domain/`                                                                                                           | its own `domain/`, `src/shared/domain/` and the TypeScript standard library |
| 2. Use cases (application) | `application/`                                                                                                      | layer 1                                                                     |
| 3. Interface adapters      | `interface-adapters/` (controllers, presenters, DTOs, mappers, repository implementations)                          | layers 1–2                                                                  |
| 4. Frameworks and drivers  | `frameworks/` (the Nest module, framework wiring; in `shared/`, the Prisma schema and client and the configuration) | everything                                                                  |

Binding rules (C-05, C-08, C-22, C-29, NFR-02, NFR-03):

- A module uses another module only through `src/modules/<module>/index.ts`, never a file inside it. That entry exports the input ports, their types and the guards, never layer 4: the Nest module and its injection tokens leave through `src/modules/<module>/frameworks/index.ts`, which only `app.module.ts` and the `*.module.ts` files import (ADR-0010, which amends ADR-0003). Each module owns its tables.
- The domain and the use cases never import `@nestjs/*`, an ORM, `express`, `jsonwebtoken`, `bcrypt`, `argon2` or any I/O library. Framework decorators live in layers 3–4 only.
- Ports (interfaces) are declared in the inner layer that **uses** them, usually the module's `application/ports/`. Adapters implement them in an outer layer.
- Use cases are generic over `gameId`. No `if (gameId === 'hexa-sort')` outside the level-schema validators registered per `gameId`.
- Data crosses boundaries as domain types inward and as DTOs outward. Mappers live in layer 3. Controllers never return entities or ORM rows.
- Cross-cutting concerns (logging, timing, error policy, authorization, caching) are aspects: decorators or proxies around use cases (C-08). Use cases never call the logger.
- Time, IDs and randomness are injected through ports, never created inside the domain. Tests use fixed or seeded sources.
- `tool/check-architecture.mjs` enforces the import rules, the module boundary and the `gameId` rule from `tool/architecture-rules.json`, in the `pre-push` hook and in CI. A violation fails the build.
- **Do not over-engineer.** Add an abstraction only when a requirement, an ADR or a second real implementation needs it. Abstractions declared in an ADR are requirements, not speculation.

Low-level details are replaceable: a low-level detail such as the database may change shortly before the defense, never the architecture, and the design must absorb that change without rewriting the project (C-31, NFR-02). The backend is one deployable service organized in modules, not microservices (C-29), and it is deployed on a public cloud host (C-28). A hard-coded low-level detail is the main design flaw to avoid.

## 4. Code conventions

- Everything in the repository is **English**: code, identifiers, comments, docs, commit messages, PR text. Team chat and `odd/tasks` logs may be Spanish.
- TypeScript `strict` mode. No `any` without a comment that justifies it.
- Names say what a thing is in the domain: `PlayerProgress`, `LeaderboardEntry`, `LevelDefinition`. No `Manager`, `Helper`, `Util` or `Data` suffix without a real reason.
- **Value objects where they add a rule** (C-32, ADR-0009): in the domain and the use cases, a concept with a rule of its own (a format, a range, an order or an operation) is a value object, not a bare number or string: identifiers, `gameId`, scores, star counts, versions. A primitive stays only where no rule applies to it (a boolean answer, a loop index), and `docs/domain-model.md` lists each one with its reason. At the boundaries (DTOs, persistence) values are primitives, and the mappers in layer 3 convert them. A value object validates itself when created and compares by value.
- **Names say the role and the layer** (course convention): Input ports are interfaces named `I<Name>UseCase`, one per use case, each declaring `execute` with its input and output types; the class that implements one is `<Name>UseCase`, the naming the assignment itself uses (§3.5). Controllers and other modules depend on the input port, never on the class. Output ports name what the inner layer needs (`ProgressRepository`, `TokenService`, `Clock`); adapters name the technology and the role (`PostgresProgressRepository`, `JwtTokenService`); presentation classes name their screen (`ProgressController`). Repositories, factories, builders and value objects carry those names too.
- One reason to change per class (SRP). Small interfaces (ISP). Depend on abstractions (DIP).
- Use bounded generics when a use case needs a capability of its input (for example `TLevel extends LevelDefinition`). Document each bound in the README.
- Consistent responses: one success envelope and one error format (RFC 9457 _problem details_ or the team's documented equivalent), mapped from domain errors in one exception filter.
- Comments explain _why_, not _what_. Short sentences, active voice, present tense.
- Prefer the platform and already-installed packages. A new dependency needs a one-line justification in the PR and must be mainstream and maintained.
- Lint and format are clean before you finish; CI fails on any warning.

### Domain model

Sources: Martin, _Clean Architecture_ (2017), chapter 20 (entities hold the critical business rules); Esposito, _Clean Architecture with .NET_ (2024), chapter 2 (strategic and tactical design) and chapter 6 (the domain layer, aggregates and the anemic model). `docs/domain-model.md` (deliverable D4) lists every domain class with its role and its aggregate; update it in the same PR as the code.

The domain uses **tactical DDD without strategic DDD** (C-32, ADR-0009): entities, aggregates that protect their rules, one repository per aggregate, and value objects where they add a rule. There are no bounded contexts, context maps or anti-corruption layers. The modules of ADR-0003 package the code; they are not bounded contexts, and the whole API shares one glossary. Domain services and domain events are not used today: every rule belongs to one aggregate, and no part of the API reacts to an event. Adding one needs a rule that requires it and a change to ADR-0009 first. Behavior in the domain also serves the Dependency Rule and the isolated tests of entities and use cases (NFR-03, C-23a).

- **Aggregates protect their rules.** An aggregate is a cluster of domain objects with one root, an entity that is the only way into it. The aggregates are `UserAccount` (`accounts`), `PlayerProgress` (`progress`, one per user and `gameId`, holding its level results and record) and `LevelDefinition` (`levels`). Every change goes through an operation of the root, which checks the rules of the whole aggregate before it changes anything.
- **One repository per aggregate.** The port (`ProgressRepository`) lives in the module's `application/ports/` and loads and saves a whole aggregate in one transaction. No repository exists for a value object or for an entity inside an aggregate. The leaderboards are queries: a query port returns application read models and changes nothing.
- **Between aggregates, only identities.** An aggregate holds the identity of another one (`UserId`, `LevelId`, `GameId`), never the object. A use case saves one aggregate; it may read others through their ports.

- **One name per concept.** Every concept has one name, recorded in the glossary of `docs/domain-model.md` with its Spanish term. Code, tests, diagrams and documents use that name and no synonym; renaming a concept renames the code in the same PR.
- **Behavior lives with its data.** The business rules live in domain classes, which expose operations named after the business intent (`recordLevelCompleted`, `mergeWith(incoming)`) and questions the rules ask (`bestStarsFor(levelId)`, `hasCompleted(levelId)`). Each operation checks its rules before it changes anything. Use cases load, call, save and respond; they never decide a business rule. When a use case reads a domain object, decides and writes the result back, the decision belongs inside the domain object (_tell, don't ask_). This is how the code avoids the anemic model.
- **No setters.** State changes only through named operations. No setters and no public fields that can change; fields are `private readonly` where they never change.
- **Read-only getters.** A read-only getter is allowed where something outside needs the value (a mapper, a presenter, a test) and cannot change the object through it. Whoever reads a value never takes a decision that belongs to the domain; if it does, move the decision into the domain.
- **Value objects** are immutable (an operation returns a new value: `score.add(points)`), compare by value with an `equals` method, validate themselves when created, and carry the behavior of their concept.
- **Entities** (every aggregate root, and any entity inside an aggregate) compare by their identity, which is a value object (`UserId`, `LevelId`).
- **Persistence stays outside the model.** The Prisma models live in the outer layers (ADR-0002). The repository adapter converts them and rebuilds the domain object through a named static method (`PlayerProgress.restore(...)`), so the domain needs no public setter or empty constructor for the ORM.
- **Label each class with the role it really plays**, in code names, docs and diagrams:

| Class or kind                                                   | Role                                                                                                         |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `UserId`, `GameId`, `LevelId`, `Score`                          | Value object                                                                                                 |
| `UserAccount`, `PlayerProgress`, `LevelDefinition`              | Entity, root of its aggregate                                                                                |
| A class with identity inside an aggregate                       | Entity, reached only through its root                                                                        |
| Level-schema validator per `gameId`                             | GoF Strategy selected by `gameId`                                                                            |
| `SyncProgressUseCase` and its input port `ISyncProgressUseCase` | Use case and its input port (layer 2)                                                                        |
| `ProgressRepository`                                            | Repository of one aggregate: the port lives in layer 2, where it is used (section 3); its adapter in layer 3 |
| Leaderboard query and its read models                           | Query port and application types (layer 2); not an aggregate                                                 |
| Logging, error policy or authorization decorator (C-08)         | Aspect (GoF Decorator around a use case)                                                                     |
| DTOs, controllers, presenters, mappers, Prisma models           | Boundary types of layers 3 and 4                                                                             |

In the class diagram, aggregate roots carry `«AggregateRoot»`, entities `«Entity»` and value objects `«ValueObject»` (tactical DDD, C-32), and every other class carries the role it plays, as `docs/diagrams/README.md` states.

## 5. Tests

Sources: assignment §3.6 (C-23 to C-26); Khorikov, _Unit Testing: Principles, Practices, and Patterns_ (2020), chapters 4, 5, 7, 8 and 10; Martin, _Clean Architecture_ (2017), chapter 28. A test protects a behavior someone can observe. It must survive a refactoring that keeps that behavior.

### What is tested, and how

| Code                                                                                        | Test                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aggregates and their value objects (layer 1)                                                | Unit tests of each rule through the operations of the aggregate root, for example `PlayerProgress.mergeWith(incoming)`. A value object is covered through the rule that uses it; one with an algorithm of its own gets its own tests. |
| Use cases (layer 2)                                                                         | Unit tests through the input port, with every output port replaced (see _Test doubles_).                                                                                                                                              |
| Aspects (C-08)                                                                              | Unit tests of the decorator around a stub of the generic use-case interface: what the aspect adds (the log entry, the mapped error, the rejected call).                                                                               |
| Repository adapters, Prisma schema and migrations                                           | Integration tests: use cases with the real repositories on an in-memory PostgreSQL.                                                                                                                                                   |
| Controllers, DTOs, validation, guards, the exception filter                                 | Endpoint tests with an HTTP test client.                                                                                                                                                                                              |
| The contract with the client                                                                | Contract tests.                                                                                                                                                                                                                       |
| Nest modules, getters, trivial constructors and DTOs, private methods, the folder structure | Not tested on their own.                                                                                                                                                                                                              |

Each entity and use case is covered by a test of its behavior (C-23a), entering through the public API of the aggregate root, the use case or the endpoint. Do not write one test per class or per method.

### Test architecture: Test → Testing API → Object Mother

1. **The test** (`it`) tells one story in the language of the domain. It sees no constructor, no `jest.fn()`, no fake and no Nest testing module.
2. **The Testing API** (`XxxTestApi`, one per use case or aggregate, in `test/support/`) builds the system under test with its doubles. It exposes `given...` methods that return `this`, one `when...` method that runs the single act and keeps the result or the error, and `then...` methods that assert. When a constructor changes, only this file changes.
3. **The Object Mother** (`ProgressMother.withBestScore(1200)`) builds valid domain objects in named states, with static methods and optional parameters. When an entity's constructor changes, only the Mother changes.

### Arrange – Act – Assert and names

- Every test has three blocks, Arrange – Act – Assert, separated by a blank line. Given – When – Then is the same structure: the Testing API may name its methods `given...`, `when...` and `then...`, and the test still reads as three AAA blocks.
- The act is one line. An `if` inside a test, or an act longer than one line, means the Testing API is missing a method.
- Name every test `should_<expected_result>_when_<condition>` in business language, without the name of a method: `should_keep_the_best_result_when_a_worse_one_is_synced`. `tool/check-test-names.mjs` rejects any other name.
- Expected values are written by hand, never computed with the algorithm under test.

### Test doubles

- Unit tests of use cases replace **every output port** (repository, password hasher, token service, clock, id generator) with a hand-written fake in `test/support/`, shared by every test that needs it. Clock, ids and random values are fixed.
- A repository fake acts as a **stub**: it returns the aggregates it was given and keeps the aggregate the system under test saves. The test asserts that **saved state**, never how many times or in what order a port was called.
- Verify a call only where the call itself is the observable result: the logger of an aspect, a third-party API.
- Never replace a domain class or a use case under test. Never verify calls on a stub. No state shared between tests (`beforeEach` that mutates shared objects), no switches in production code for tests.

### Integration tests on an in-memory PostgreSQL

- Use cases run with the **real repository adapters** on **PGlite** (`@electric-sql/pglite`). PGlite is PostgreSQL compiled to WebAssembly, and it runs in memory inside the test process, with no files and no Docker (C-24a).
- The test setup starts a PGlite instance and serves it on a free local port with `PGLiteSocketServer` (`@electric-sql/pglite-socket`). It then runs `prisma migrate deploy` against that URL and builds the same Prisma client and adapters that production uses. The schema comes only from the migrations, never from `prisma db push` or a schema sync (ADR-0002).
- The socket server accepts one connection at a time. The Prisma client of the tests therefore uses a pool of one connection, and the integration suites run serially. Each test starts from empty tables.
- Why PGlite: it is the PostgreSQL engine itself. JSONB, `CHECK` constraints, expression indexes and the SQL of the leaderboards behave as in production, and the production migrations run unchanged.
- Alternatives the team rejected:
  - SQLite in memory: another dialect, and Prisma would need a second schema, so the production migrations would not run.
  - `pg-mem`: an incomplete emulation of PostgreSQL.
  - `startPrismaDevServer` from `@prisma/dev`: the Prisma documentation marks it undocumented and unstable.
  - Testcontainers: real PostgreSQL, but not in memory, and it needs Docker on every laptop and in CI.
- The save-and-recover flow of progress runs end to end for each variant (C-24c).

### Endpoint tests

- `supertest` drives the real Nest application on the in-memory PostgreSQL above, with a fixed clock (C-24b). These tests check what the contract publishes: route, status code, envelope and body.
- Every endpoint that takes a `gameId` has a test that stores data of two variants and gets only the requested one back, and a test for an unknown `gameId`.
- Every endpoint also has tests for a validation error (`400`, error envelope of FR-25a) and, where it applies, for a missing token (`401`) and a missing role (`403`, ADR-0006).
- Keep endpoint tests few: the rules are already covered by the unit tests.

### Contract tests

- The request and response examples of `docs/openapi.yaml` are validated against the running API (ADR-0002, ADR-0004).
- On top of them, the API verifies the client's **Pact** (C-26). The app's consumer tests produce the pact file, and a pull request copies it into `test/contract/pacts/`, so no broker is needed. A provider test runs `Verifier` from `@pact-foundation/pact` against the API on the in-memory PostgreSQL, with one state handler per provider state; each handler seeds data through the use cases.
- Both run in CI on every pull request (C-13).

### TDD workflow for backend code

The backend code is test-driven: every domain rule, use case and aspect.

1. **Story.** Start from a spec `S#` of the task document. Its Given – When – Then is the story of the test.
2. **Red.** Write the test in business language, calling a Testing API that does not exist yet.
3. **Red for the right reason.** Create the Testing API, the Mother and the empty use case and its input port, so the test compiles and fails because the behavior is missing.
4. **Green.** Write the minimum code in the aggregate or the use case, and nothing for the next case.
5. **Refactor** with the test green. If a refactoring that keeps the behavior breaks a test, the test was fragile: fix the test.
6. **Next case** of the same rule (edges, errors), back to step 2.
7. **Edges last.** Controller, DTO, mapper and module wiring are not test-driven. They get the endpoint and contract tests above.

Coverage is an alarm, not a goal: the 90 % gate of `tool/check-coverage.mjs` stays, and no test is written only to raise it.

## 6. Git workflow

- `main` is protected. Every change enters through a pull request with green CI and, once the three members have joined, one approval.
- One branch per task: `feat/<task>`, `fix/<task>`, `docs/<task>`, `test/<task>`, `refactor/<task>`, `chore/<task>`.
- Commits follow Conventional Commits, in English: `feat(progress): add progress sync endpoint by gameId`.
- Scopes: `domain`, `application`, `adapters`, `frameworks`, `auth`, `progress`, `leaderboard`, `levels`, `openapi`, `aop`, `ci`, `docs`, `readme`, `deps`, `deps-dev`, `claude`, `release`, `workspace`.
- Never commit on `main`, never force-push, never skip hooks (`--no-verify`). Hooks in `.claude/hooks/` and lefthook enforce this.
- PRs are squash-merged. The PR title is the final commit message, so it follows Conventional Commits too.
- A change the client also needs starts here, in the contract, and gets a linked PR with the same slug in `hexablock-app`.

## 7. Definition of Done (every PR)

- [ ] Traces to requirement IDs and, for substantial work, to an `odd/tasks/` document.
- [ ] Tests written first where applicable; all tests pass locally and in CI.
- [ ] Lint, format and the architecture check are clean.
- [ ] `docs/openapi.yaml` is regenerated when an endpoint changes; breaking changes are flagged in the PR.
- [ ] README sections affected (patterns, SOLID, AOP, architecture) are updated.
- [ ] An `AI_USAGE.md` entry exists for every significant AI-assisted change.
- [ ] Third-party code is cited in code and in `THIRD_PARTY_NOTICES.md`.

## 8. AI usage and academic integrity

- The team owns every line. Architecture and pattern choices are decided by the team; AI implements and advises.
- Log each significant AI use in `AI_USAGE.md` (tool, prompt, result, what the team changed, lessons).
- Never paste credentials, tokens, `.env` contents or personal data into a prompt. Never commit secrets.
- When an agent adapts code from a source, it adds a citation comment: `// Adapted from: <title>, <url>`.
- Never copy code from another team or an uncited public repository.
- Never commit copyrighted books or course PDFs.

## 9. Commands

Available now:

```bash
npm install                          # once after cloning: git hooks (commitlint, lefthook)
node tool/check-architecture.mjs     # Clean Architecture import rules and the gameId rule
node tool/check-test-names.mjs       # should_<result>_when_<condition>
node tool/check-readme.mjs           # README excerpts match the code; links, images, anchors and paths resolve
node tool/check-coverage.mjs         # 90% minimum in domain and use cases (after a coverage run)
node tool/class-model/generate.mjs   # redraw the class and layers diagrams from docs/diagrams/class-model.json
node tool/class-model/generate.mjs --check   # diagrams up to date and the UML rules of the model
node tool/class-model/check-code.mjs # the class model and the code of src/ match, in both directions
```

A pull request that adds, removes or changes a class, an interface, a member or a relation in `src/` updates `docs/diagrams/class-model.json` and runs the generator in the same pull request; `check-code.mjs` names every difference with its file and line.

Added by task 0001 when the project is scaffolded (CI already runs them once `src/` exists):

```bash
npm run start:dev                    # run locally
npm run lint -- --max-warnings=0     # ESLint, zero warnings
npm run format:check                 # Prettier
npm run build                        # compile
npm test -- --coverage               # unit tests with coverage
npm run test:e2e                     # integration and endpoint tests
```

The quality gates are described in `CONTRIBUTING.md`. A rule that matters has a check; if you add a rule here, add its check too.

## 10. Working with another AI agent (Codex, ChatGPT, Copilot)

Everything above applies to any agent. Claude Code adds automation in `.claude/`; other agents can use the same material by hand:

- `.claude/skills/<name>/SKILL.md` and `.claude/agents/*.md` are plain Markdown instructions. Ask the agent to read and follow one, for example: "read `.claude/skills/ship/SKILL.md` and follow it to open the pull request".
- For a substantial task, create the task document from `odd/_TEMPLATE.md`, get the specs approved, then implement test first (`odd/README.md`).
- The git hooks (lefthook), the CI and the protection of `main` apply to everyone, whatever the agent. The Claude Code hooks do not run in other agents, so never use `--no-verify`, never push to `main` and never force-push.
- Record the tool and model in `AI_USAGE.md` (for example "Codex, GPT-5") in every entry.
