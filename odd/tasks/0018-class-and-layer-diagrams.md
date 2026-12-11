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
- [x] **T7** After #44: merge `main`, rebuild the model with the input ports and the shared level errors, regenerate and review the images by tiles.

## Verification

| Spec | Evidence | Verdict |
|---|---|---|
| S1 | `generate.test.mjs`: every class drawn, the composition-root note drawn, width over height between 0.75 and 1.6; `uml.test.mjs` | Pass |
| S2 | `rules.test.mjs` (one test per rule, member-matched and stale contradictions); `generate.mjs --check` with `linesThroughBoxes`, `linesThroughDecorations`, `linesAlongBorders`, `linesThroughTitles`, `labelCollisions`, `shortEnds`, `sharedEnds` and `labelsFarFromEnd` | Pass |
| S3 | `check-code.test.mjs` (one test per kind of difference, «bind» as heritage or use, types through `umlType`); `check-code.mjs` on `src/` | Pass |
| S4 | `overlappingChips`, `chipsOutsideRing`, `linesThroughChips`, `titlesOnRing` = 0 | Pass |
| S5 | `generate.mjs --check` compares SVG, draw.io, explorer and the PNG's source hash | Pass |

## Open questions

- Answered by Eduard's review (2026-12-09): the composition root stays out as boxes and is named in a note of the class diagram that says where the aspects are applied; a binding is a «bind» (dashed line, open arrowhead), never a realization, owned by each input port; the layout must be squarer and readable at README size; the contradictions are fixed in the code by PR #44 (task 1) and PR #45 (task 2).

## Log

- 2026-12-08 — Eduard Velasco (group chat, faithful paraphrase): start with the API diagrams; use the ELK generator of app PR #31, one full image per diagram; draft PR for his review.
- 2026-12-09 — Valentina Maza with Claude: step 0 done, model and check written, diagrams generated and reviewed by zones.
- 2026-12-09 — Eduard's review of the PR (request changes, groups A to D) and his prompt for it. Team decisions that prevail: the API keeps the tactical-DDD stereotypes `«AggregateRoot»`, `«Entity»`, `«ValueObject»` (C-32, ADR-0009; decision 19 belongs to the app); static constants are private like every attribute (decision 1, changed in PR #44); `knownContradictions` matches whole entries and fails on stale ones. Group D went into PR #44.
- 2026-12-09 — Group A: the notation fixes (A1, A2, A3, A7, A8, A9, A10, A11), new checks for lines on borders, through template boxes, notes and titles, and for labels (A4, A5, A6), the bands wrapped into rows (A17: 11 700 x 11 400 px instead of 19 000 x 9 000), and the layers diagram fixes with two new checks (A12 to A15). Group B: `docs/diagrams/README.md`. 48 tool tests pass.
- 2026-12-10 — Valentina Maza (prompt textual, después de mergear #44 y #41): «3. #43 (feat/class-and-layer-diagrams): haz todo el punto 1 de "Next work" del estado en orden: merge de main, los dos fixes del tool con test en rojo primero, reconstruir el modelo (120 clases, 0 contradicciones), regenerar, check-code, tests del tool y del generador, revisar los PNG por partes a resolución completa, actualizar ODD 0018 y AI_USAGE.md (el prompt textual en español en el ODD y la traducción al inglés en AI_USAGE.md), responder el review de Eduard punto por punto en inglés y gh pr ready 43.» y «Detente y pregúntame antes del push de #43 y antes de publicar la respuesta al review.»
- 2026-12-10 — Valentina Maza with Claude: `main` merged; the jog and destructured-parameter fixes redone with red tests; the model rebuilt from the code (120 classes, 93 records, 0 known contradictions: #44 fixed the rule contradictions of groups C and D; the `PlayerProgress` changes of #45 will update the model in that pull request); diagrams regenerated; `check-code.mjs`, `generate.mjs --check` and 52 tool tests pass; four label-over-line warnings remain.
- 2026-12-10 — Una revisión por tiles encontró defectos que ningún check cubría. Valentina Maza (prompt textual), a la pregunta de si hacer push o arreglar primero: «Arreglar primero».
- 2026-12-10 — Valentina Maza with Claude: new checks, each with a red test first: `shortEnds` (a line turns less than a marker before its box), `sharedEnds` (ends of different relations on one spot), `labelsFarFromEnd` and `titlesOnRing`; the router lengthens the last segment or enters from the side, spreads shared ends and keeps labels near their end; dashed lines that share a run start their pattern at the target. Eight labels still lie over another line (warnings).
