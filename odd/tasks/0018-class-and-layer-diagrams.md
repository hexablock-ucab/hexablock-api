# 0018 — Class and Clean Architecture layers diagrams, generated from a model the code is checked against

- **Status:** In review
- **Owner:** Valentina Maza
- **Branch / PR:** `feat/class-and-layer-diagrams` · draft PR
- **Requirements:** C-11 (a, b), C-05, C-08, C-13, NFR-02, NFR-03
- **ADRs:** ADR-0003, ADR-0009

Number 0018: PRs #41 and #42 both open a task 0016, and 0017 is left for whichever renumbers.

## Objective

The API gets the two mandatory diagrams of assignment §4 (class diagram and Clean Architecture layers), generated from `docs/diagrams/class-model.json` with the ELK renderer of hexablock-app PR #31, and a check that keeps the model and the code equal in both directions.

## Problem

`main` had only the entity-relationship diagram, which C-11 does not require. The diagrams are among the most evaluated deliverables, and a hand-drawn diagram drifts from the code. The app's experience (2026-12-01 diagram corrections) showed the PlantUML views per package do not read as one UML class diagram.

## Scope

- In scope: `docs/diagrams/class-model.json` (109 classes, 94 records, 5 exclusions); `tool/class-model/` (renderer, layers figure, UML rules, model-versus-code check, tests); generated SVG, PNG, draw.io and explorer; CI, `pre-push`, `package.json` scripts; `AGENTS.md` §9; `docs/diagrams/README.md`; the *Architecture* section of `README.md`; `THIRD_PARTY_NOTICES.md`; `AI_USAGE.md`.
- Out of scope: changing `src/` (the contradictions below go to the audit in progress); the other README sections; the per-module support views (one full diagram reads well with the explorer).

## Specs

- **S1** (C-11a): one class diagram with every class of `src/` (Nest modules excepted, with their reason), the layer of each class (band, color, mark), stereotypes, patterns as notes, generics in template notation and every instantiation as `«bind» <T = …>`.
- **S2** (decisions 1–20 of 2026-12-01, D-1 to D-6 of 2026-12-02): the generator fails on every rule of decision 20 and on any line that crosses a class box; a rule the code breaks is listed in `knownContradictions` and drawn as the code is.
- **S3**: `check-code.mjs` compares model and code in both directions and reports each difference with its file and line; it has its own tests.
- **S4** (C-11b): the layers diagram has the four concentric layers with the real classes per module sector, ports on the border with the adapters that realize them, arrows to the center, the three aspects, a legend and the tests as the outer ring.
- **S5** (C-11): every diagram has a high-resolution PNG, an SVG and an editable `.drawio` source; the README embeds one image per diagram.

## Allowed edit surfaces

- `tool/class-model/**`, `docs/diagrams/**`, `.github/workflows/ci.yml`, `lefthook.yml`, `package.json`, `package-lock.json`
- `README.md` (*Architecture* only), `AGENTS.md` §9, `THIRD_PARTY_NOTICES.md`, `AI_USAGE.md`, this file

## Tasks

- [x] **T1** Review the four reference repositories (step 0); comparison in the PR.
- [x] **T2** (S1, S2) Model from the code, curated; renderer adapted to the notation decisions; UML rules.
- [x] **T3** (S3) `code-model.mjs` and `check-code.mjs` with tests.
- [x] **T4** (S4) Layers figure from the model.
- [x] **T5** (S5) Images reviewed by zones; README and `docs/diagrams/README.md`.
- [x] **T6** CI, hook, scripts, `AGENTS.md`, notices, `log-ai-usage` entry.

## Verification

| Spec | Evidence | Verdict |
|---|---|---|
| S1 | `generate.test.mjs`: every class drawn; the `«bind»` label of each use case | Pass |
| S2 | `rules.test.mjs` (one test per rule); `generate.mjs --check`; `linesThroughBoxes` = 0 | Pass |
| S3 | `check-code.test.mjs` (11 tests: one per kind of difference); `check-code.mjs` on `src/` | Pass |
| S4 | `overlappingChips` = 0; image reviewed by zones | Pass |
| S5 | `generate.mjs --check` compares SVG, draw.io, explorer and the PNG's source hash | Pass |

## Open questions

- **Q1:** The Nest modules are the composition root. They have no members (only decorator metadata), so they are excluded from the class diagram and drawn as «Composition Root» in the layers diagram. Is that the representation Eduard wants?
- **Q2:** The use cases realize `IUseCase<TInput, TOutput>` with concrete types; the diagram draws that as a realization labelled `«bind» <TInput = …, TOutput = …>` instead of a separate «bind» arrow to an anonymous bound class. Acceptable?
- **Q3:** The contradictions in the PR (public static constants, public fields read by other classes, interface properties, two error classes declared in two modules) wait for the audit's decision.

## Log

- 2026-12-08 — Eduard Velasco (group chat, faithful paraphrase): start with the API diagrams; use the ELK generator of app PR #31, one full image per diagram; draft PR for his review.
- 2026-12-09 — Valentina Maza with Claude: step 0 done, model and check written, diagrams generated and reviewed by zones.
