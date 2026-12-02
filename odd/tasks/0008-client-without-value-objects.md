# 0008 — Client without value objects, tactical DDD in the API and the test rules

- **Status:** Verifying
- **Owner:** Eduard Velasco
- **Branch / PR:** `feat/client-without-value-objects` · #29; paired with the pull request of the same slug in `hexablock-app`
- **Requirements:** C-17, C-19a, C-23, C-24, C-26, C-32, C-13, C-08
- **ADRs:** 0002, 0003, 0004, 0006; new 0009 (_Proposed_)

## Objective

The requirements, the API's domain rules and its test rules state the team's decisions of 2026-12-01: the client uses no value objects, the API uses tactical DDD without strategic DDD, and the API's tests follow one architecture and one TDD workflow.

## Problem

C-32 still asks both repositories to model every concept as a value object, and C-19a calls the `int` of Hexa Merge a value object. C-17 still says the delivery date is pending. `AGENTS.md` §4 excludes aggregates, although the progress of a variant and its level results must change together under one rule (FR-12, FR-21). `AGENTS.md` §5 does not say how a test is built, which doubles to use, how the in-memory database of assignment §3.6 works with Prisma and PostgreSQL, or how Pact fits.

## Scope

- In scope: C-17, C-19a and C-32 with the exact text of the team's decision, plus a revision-history line; ADR-0009; `AGENTS.md` §4 (domain model) and §5 (tests); `docs/diagrams/README.md` (stereotypes); the domain checklist of `.claude/agents/architecture-reviewer.md`; the README placements and test summary; review comments on open pull requests that contradict these decisions.
- Out of scope: code, the Prisma schema and test dependencies (task 0001); `docs/domain-model.md`, which is open in #27 and belongs to its author; the app's ADR-0010 and its rules.

## Specs

- **S1** (C-17, C-19a, C-32): `docs/requirements.md` holds the rows C-17 and C-32 and the change to C-19a exactly as the team's decision of 2026-12-01 states them, plus a revision-history line dated 2026-12-01. The file is byte-identical to the one in the paired `hexablock-app` pull request.
- **S2** (C-32): ADR-0009 (_Proposed_) records tactical DDD (entities, aggregates that protect their rules, one repository per aggregate, value objects where they add a rule) and no strategic DDD, justified by the requirements, and says how it keeps the rules merged in #23.
- **S3** (C-32, C-11): `AGENTS.md` §4 and `docs/diagrams/README.md` name the aggregates, the repository rule, the identity references between aggregates and the `«Aggregate Root»` stereotype; no sentence excludes aggregates any more.
- **S4** (C-23, C-24, C-26, C-13): `AGENTS.md` §5 states the Test → Testing API → Object Mother architecture, AAA with `should_<result>_when_<condition>`, the test doubles of option B (every port replaced, the repository as a stub that keeps the saved state, state asserted and not calls), tests over use cases, services and aggregates, integration on PostgreSQL in memory with Prisma and the production migrations, endpoint tests with `supertest` including the `gameId` filter, Pact provider verification and the TDD workflow.
- **S5**: open pull requests of other authors that contradict S1–S4 get a review comment in Spanish on the affected line; their branches are not touched.

## Allowed edit surfaces

- `docs/requirements.md`
- `docs/adr/0009-tactical-ddd-in-the-api-domain.md` (new)
- `AGENTS.md`
- `docs/diagrams/README.md`
- `.claude/agents/architecture-reviewer.md`
- `README.md`
- `odd/tasks/0008-client-without-value-objects.md` (this file)
- `AI_USAGE.md`

## Tasks

- [x] **T1** (S1) Replace C-17, C-19a and C-32; add the revision-history line.
- [x] **T2** (S2) Write ADR-0009.
- [x] **T3** (S3) Update `AGENTS.md` §4, `docs/diagrams/README.md`, the reviewer checklist and the README.
- [x] **T4** (S4) Rewrite `AGENTS.md` §5.
- [x] **T5** (S5) Review comments on the open pull requests.
- [x] **T6** `AI_USAGE.md` entry.
- [ ] **T7** (S1) Compare `docs/requirements.md` with the paired app pull request once it exists.

## Verification

This task changes documents only; there is no `src/` yet.

```bash
npx prettier --check AGENTS.md README.md docs/adr/0009-tactical-ddd-in-the-api-domain.md docs/diagrams/README.md odd/tasks/0008-client-without-value-objects.md
node tool/check-architecture.mjs
node tool/check-test-names.mjs
node tool/check-levels.mjs
node --test "tool/test/*.test.mjs"
git diff <app-branch>:docs/requirements.md -- docs/requirements.md   # S1, once the app branch exists
```

| Spec | Evidence | Verdict |
|---|---|---|
| S1 | Diff of `docs/requirements.md` against the text of the decision | Pass (review); app comparison pending (T7) |
| S2 | `docs/adr/0009-tactical-ddd-in-the-api-domain.md` | Pass (review) |
| S3 | `AGENTS.md` §4, `docs/diagrams/README.md` | Pass (review) |
| S4 | `AGENTS.md` §5 | Pass (review) |
| S5 | Review on #27: https://github.com/hexablock-ucab/hexablock-api/pull/27#pullrequestreview-6138577088 | Pass |

## Open questions

- None.

## Next step

Open the paired app pull request with a byte-identical `docs/requirements.md`, then link the two pull requests.

## Log

Append-only. User prompts verbatim, decisions with who decided, delegations, verdicts, commits and PRs.

- 2026-12-01 — Eduard Velasco (prompt): "Lee W/docs/auditoria/2026-12-01-decisiones-eduard.md (manda), y de W/docs/auditoria/ las secciones de la api en 2026-12-01-revision-prs.md y 2026-12-01-pruebas.md. W = ../hexablock-workspace. Del enunciado (W/context/proyecto/ENUNCIADO_HexaBlockSuite_v1.0.md) lee §3.2, §3.5, §3.6 y §5.2. Tarea, en una rama `feat/client-without-value-objects` (par con la app, mismo slug; enlaza el PR de la app cuando exista): 1. Cambia C-17, C-19(a) y C-32 en docs/requirements.md con el texto EXACTO del archivo de decisiones; docs/requirements.md tiene que quedar idéntico al de la app. 2. ADR nuevo (Proposed): el dominio de la api usa DDD táctico (entidades, agregados que protegen sus reglas, un repositorio por agregado, value objects donde aporten una regla) y no DDD estratégico. Justifícalo con los requisitos (el dominio es pequeño: usuarios, progreso, ranking, niveles) y explica cómo convive con lo fusionado en #23. Actualiza AGENTS.md y docs/diagrams/README.md en lo que cambie. 3. Reglas de pruebas en AGENTS.md §5: arquitectura Test → Testing API → Object Mother; AAA y nombre should_[resultado]_when_[condicion]; mocks según la opción B; pruebas sobre casos de uso, servicios y agregados; integración con base de datos en memoria como pide §3.6 (decide y justifica cómo hacerlo con Prisma y PostgreSQL); endpoints probados con cliente HTTP incluyendo el filtro por gameId; Pact; flujo TDD para el código del backend. Parte del texto propuesto en 2026-12-01-pruebas.md. No toques las ramas de los PR abiertos de otra persona (#25–#28): si algo de ellos choca con estas decisiones, deja un comentario de revisión en español en la línea afectada. Abre el PR sin fusionar. Al terminar, resumen corto."
- 2026-12-01 — Decisions (Eduard Velasco, `2026-12-01-decisiones-eduard.md`): no value objects in the client; tactical DDD without strategic DDD in the API, recorded in an ADR; test doubles by option B; exact text of C-17, C-19a and C-32.
- 2026-12-01 — Agent decision, delegated by the prompt ("decide y justifica"): integration tests run on PGlite (PostgreSQL in memory) served by `pglite-socket`, with `prisma migrate deploy`; SQLite, `pg-mem`, `@prisma/dev` and Testcontainers rejected (reasons in `AGENTS.md` §5). APIs checked with context7 (PGlite socket server, Prisma local Postgres, Pact JS `Verifier`).
- 2026-12-01 — Agent decision: ADR number 0009, because 0007 and 0008 are taken by the open pull requests #28 and #26. Pact stays on top of the `openapi.yaml` examples, as ADR-0002 allows, not instead of them.
- 2026-12-01 — Review of the open pull requests: #25 is merged; #26 and #28 do not contradict these decisions; #27 does (its modeling rules exclude aggregates and its spec S1 forbids the word), so it gets review comments.
- 2026-12-01 — Agent: opened #29 (not merged); posted a review with three comments in Spanish on #27 (`docs/domain-model.md` lines 19 and 24, `odd/tasks/0007-data-model.md` line 24). The paired app pull request does not exist yet (T7).
- 2026-12-01 — Eduard Velasco (prompt): "okey eso de c-32 que accion hay que tomar?"
- 2026-12-01 — Agent: the legend of `docs/requirements.md` (on `main`) defines *derived* for a choice the team makes where the assignment leaves it open, and has no "design decision" value. C-32's source column is now `derived (app ADR-0010, api ADR-0009)`; the row text is unchanged. The paired app pull request must copy the file as is.
