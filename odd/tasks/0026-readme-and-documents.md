# 0026 — README and documents completed

- **Status:** Verifying
- **Owner:** Eduard Velasco (coordinating session); work done with Claude Code
- **Branch / PR:** `docs/readme-and-documents`
- **Requirements:** C-06, C-07, C-09, C-10, C-18, FR-25
- **ADRs:** 0007 (deployment provider), 0008 (offline sync)

## Objective

The README, the ADRs, the contract text and `AI_USAGE.md` say what the repository really does, with no open entry and no internal process text.

## Problem

The README had a thin layer table, no excerpts tied to real files, no step-by-step guide to add a variant, and it implied test-driven development the history does not show. ADR-0008 was still proposed. `AI_USAGE.md` had open entries. Public files held group-chat wording and workspace paths.

## Scope

- In scope: `README.md`, `docs/adr/0007-*`, `docs/adr/0008-*`, `AI_USAGE.md`, `tool/check-readme.mjs` and its test, `lefthook.yml`, the CI workflow, `package.json`, `CONTRIBUTING.md`, internal process wording in `AGENTS.md`, `CLAUDE.md`, `odd/README.md` and tasks 0018 to 0020.
- Out of scope: `src/`, tests, `docs/openapi.yaml` (the `ErrorDetail.field` description goes on `docs/error-detail-field`, so the OpenAPI hook does not run here), the game screenshots (the API README carries none), `docs/diagrams/` (another task cleans it), the per-member reflections in `AI_USAGE.md`.

## Specs

- **S1** (C-06, C-07): Given the README, then the layer table lists folder, contents with real files and what each layer must not do; the status block matches the deployed API.
- **S2** (C-06): Given the Design Patterns table, then each row names a pattern the code implements, the file, a 5 to 15 line excerpt that appears unchanged in that file, and the justification; five SOLID examples have the same excerpts.
- **S3** (C-09): Given _Adding a variant_ and _Generic Engine_, then an endless and a level-based variant can be added by following the steps with the files named.
- **S4** (C-18): Given the testing section, then it claims red-first only where an ODD task records it, and links those tasks.
- **S6** (C-10): Given public files, then they hold no person's name as justification, no group message, no private repository and no local path outside verbatim prompts.
- **S7**: Given ADR-0007 and ADR-0008, then both are Accepted and record one history entry per change of course.
- **S8** (C-10): Given `AI_USAGE.md`, then no entry is open, tools are named uniformly, the critical evaluation states facts with PR evidence, and each member has a section to write.

## Allowed edit surfaces

- `README.md`, `AI_USAGE.md`, `AGENTS.md`, `CLAUDE.md`, `odd/README.md`, `odd/tasks/0018-*`, `0019-*`, `0020-*`, `odd/tasks/0026-readme-and-documents.md`
- `docs/adr/0007-deployment-provider.md`, `docs/adr/0008-offline-sync.md`

## Tasks

- [x] **T1** (S1, S2, S3, S4) Rewrite the README sections.
- [x] **T2** Moved to `docs/error-detail-field`: describe `ErrorDetail.field` and add the example.
- [x] **T3** (S6) Remove internal process text.
- [x] **T4** (S7) Accept ADR-0008 and add histories.
- [x] **T5** (S8) Close `AI_USAGE.md`.
- [x] **T6** `log-ai-usage` entry.
- [x] **T7** (S1–S4) Add `tool/check-readme.mjs` and `tool/test/check-readme.test.mjs`, in `lefthook.yml` (pre-push), the CI, `package.json`, `AGENTS.md` §9 and `CONTRIBUTING.md`, after the review of #50 found that the README claimed a check the repository did not hold.

## Verification

This task changes documents, plus the README checker added after review; its tests were written with the checker, not before it. The executable checks are below.

```bash
node tool/check-readme.mjs          # excerpts, links, images, anchors, paths
node --test tool/test/check-readme.test.mjs
npx prettier --check README.md AI_USAGE.md docs odd
npm run lint -- --max-warnings=0
npm run build
npm test
npm run test:e2e
node tool/check-architecture.mjs
node tool/check-test-names.mjs
node tool/class-model/generate.mjs --check && node tool/class-model/check-code.mjs
```

| Spec       | Evidence                                                                                              | Verdict |
| ---------- | ----------------------------------------------------------------------------------------------------- | ------- |
| S1–S4      | `node tool/check-readme.mjs`: 15 excerpts, 71 links and images, 50 paths; 6 tests of the checker pass | Pass    |
| S6, S7, S8 | `grep -rn "TODO\|Pending" README.md AI_USAGE.md docs/adr`                                             | See PR  |

## Open questions

- The levels preview image was removed: the API README carries no game screenshots (assignment §6.1 puts _Demo / Screenshots_ in the game repository), and its old visual style is not the one the app is adopting.
- The verbatim prompts of earlier entries still contain workspace paths and chat references. Keeping them preserves the record; removing them edits quotes. The team decides.
- Whether to state one number for the share of AI-assisted code. The log gives a measured lower bound and leaves each member's estimate to their own section.

## Next step

Each member writes their section of _Reflections of each team member_ in `AI_USAGE.md`, in the first person.

## Log

- 2026-12-11 — Eduard (prompt, through a coordinating session): "Lee y ejecuta completo, en este orden, estos dos archivos: 1) prompts/2026-12-11/6-api-readme-y-documentos.md 2) prompts/2026-12-11/00-comun-api.md (bloque común: reglas de TDD, hooks, modelo de clases, PR sin fusionar). Trabaja en tu worktree de hexablock-api, rama nueva desde origin/main. Si no puedes leer esos archivos, párate y dilo; no improvises la tarea."
- 2026-12-11 — Decision: the named constructors are listed as an idiom, not as GoF Factory Method, because the audit says not to claim it.
- 2026-12-11 — Decision: verbatim Spanish prompts are left unchanged.
- 2026-12-11 — Review of #50 (Eduard, relayed): the README and the log claimed a check that was not in the repository. Decision: add the checker with its test and wire it into the pre-push hook and the CI, next to the other checks.
- 2026-12-11 — Request relayed from Eduard for #50: the README should be easy to navigate. Done: badges derived from `package.json`, the Node range from `engines`, table of contents, Features table, Quick start, Endpoints table generated from `docs/openapi.yaml`, curl example with the contract's response bodies, Project structure, Troubleshooting limited to problems the team met. No fixed test counts; no game screenshots.
- 2026-12-11 — Eduard (relayed): no game images in the API README. Removed `levels/hexa-fit-preview.png` and its embed in `levels/README.md`; the README now shows a real Hexa Fit and a real Hexa Sort level file with the meaning of their sections. `tool/check-readme.mjs` compares excerpts ignoring whitespace, so Prettier can format JSON excerpts.
