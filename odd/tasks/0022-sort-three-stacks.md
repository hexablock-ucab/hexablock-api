# 0022 — Hexa Sort levels for a tray of three stacks

- **Status:** In progress
- **Owner:** Eduard Velasco (decision), Valentina Maza (implementation with Claude Code)
- **Branch / PR:** `feat/sort-three-stacks` (same branch in `hexablock-app`)
- **Requirements:** FR-51, FR-55, NFR-05, SORT-6, SORT-7
- **ADRs:** ADR-0004

## Objective

The ten Hexa Sort levels carry move thresholds measured with the tray of three stacks that the app now offers, and FR-51 says so in both repositories.

## Problem

Eduard decided on 2026-12-08 that the Hexa Sort tray offers three stacks at a time, as the genre does (app task 0031).
A player who chooses among three stacks needs fewer moves, so the thresholds of SORT-7, set by `tool/simulate-sort.mjs` with one offered stack, are too generous.

## Scope

- In scope: FR-51 in `docs/requirements.md` (identical to the app's); the simulator plays with three offered stacks and a refill after the three are used; the `moveThresholds` and `version` of the ten Sort levels; `levels/README.md`; `docs/level-format.md` and the schema example where they show the thresholds.
- Out of scope: the level format. The validator accepts only `seed`, `colors` and `stackSize` in `tray`, and nothing new is needed: the tray size is a rule of the game (SORT-6), not a level parameter.

## Specs

- **S1** (SORT-6, NFR-05): the simulator offers three stacks drawn in slot order, keeps a used slot empty until the three are used, and then draws three more; the first tray of the schema example is the shared test vector.
- **S2** (SORT-7): running the simulator again gives the stored thresholds of each level (reproducible).
- **S3** (SORT-7, FR-54): each level's seed is won by the greedy player within its 3★ threshold, and each level is won in at least 75 % of the 400 simulated games (task 0003, S5).
- **S4** (FR-51): FR-51 is identical in both repositories.
- **S5** (ADR-0004): `npm run check:levels` accepts the ten files; the format does not change.

## Allowed edit surfaces

- `tool/simulate-sort.mjs`, `tool/test/simulate-sort.test.mjs`, `levels/hexa-sort/`, `levels/README.md`, `docs/level-format.md`, `docs/schemas/examples/hexa-sort-001.json`, `docs/requirements.md`, `AI_USAGE.md`, this file

## Verification

```bash
node --test tool/test/simulate-sort.test.mjs
node tool/simulate-sort.mjs
npm run check:levels
node tool/check-test-names.mjs
```

| Spec | Evidence | Verdict |
|---|---|---|

## Open questions

## Log

- 2026-12-10 — Request from Eduard (prompt 1 of 6, original in Spanish): "Antes de empezar, prepara el entorno tú mismo: junto a este repositorio deben estar hexablock-api y hexablock-workspace (si falta alguno, clónalo de https://github.com/hexablock-ucab/<nombre>). En hexablock-workspace haz git fetch, git checkout docs/trabajo-nocturno-2026-12-01 y git pull; si tiene cambios sin guardar, no los toques y avísame. Si falta alguna herramienta (Flutter, un navegador), instálala o dime qué hace falta. Después lee y ejecuta ../hexablock-workspace/prompts/2026-12-08-noche/F-sort-tres-pilas.md y respeta ../hexablock-workspace/prompts/2026-12-08-noche/00-comun.md. Trabaja en una rama nueva desde origin/main. Haz commit y push al cerrar cada paso. No uses AskUserQuestion ni subagentes."
