# 0016 — Render the entity-relationship image again

- **Status:** Done
- **Owner:** Eduard Velasco
- **Branch / PR:** `docs/render-diagrams`
- **Requirements:** C-11
- **ADRs:** —

## Objective

`docs/diagrams/er-diagram.png` shows what `er-diagram.puml` says.

## Problem

The source changed to key-value stats (`stats_config`, `stats`) and the image was not rendered again.

## Scope

- In scope: the image.
- Out of scope: the class and Clean layers diagrams, which do not exist yet.

## Specs

- **S1** (C-11): the PNG is rendered at 2x from the current source.

## Allowed edit surfaces

- `docs/diagrams/er-diagram.png`, `AI_USAGE.md`, `odd/tasks/0016-render-er-diagram.md`

## Tasks

- [x] **T1** (S1) Render with PlantUML 1.2026.10 and Java 21, and read the image.
- [x] **T2** `AI_USAGE.md` entry.

## Verification

| Spec | Evidence | Verdict |
|---|---|---|
| S1 | PlantUML exits 0; the image shows `stats_config` and the `stats` columns | Pass |

## Open questions

The class diagram and the Clean Architecture layers diagram (C-11) are still marked pending in `docs/diagrams/README.md`.

## Next step

Review and merge.

## Log

- 2026-12-08 — Request (original in Spanish): "If the images of hexablock-api are older than their sources, render them in another pull request."
