# Levels

The hand-designed levels of Hexa Fit (15, FR-46) and Hexa Sort (10, FR-55), one file per level in the format of [`docs/level-format.md`](../docs/level-format.md).
The app bundles these files (FR-04) and the API serves them (FR-23), so this folder is their single source.
Task document: [`odd/tasks/0003-hand-designed-levels.md`](../odd/tasks/0003-hand-designed-levels.md).

Difficulty grows from 1 to 5, three levels per step in Hexa Fit and two in Hexa Sort.

## Hexa Fit

![The 15 Hexa Fit levels: each figure colored by its reference solution, and the pieces as the tray offers them](hexa-fit-preview.png)

| # | Difficulty | Cells | Pieces (cells each) | Solutions | Par moves | Par time |
|---|---|---|---|---|---|---|
| 1 | 1 | 7 | 2 (3, 4) | 6 | 5 | 30 s |
| 2 | 1 | 8 | 3 (3, 2, 3) | 2 | 9 | 40 s |
| 3 | 1 | 10 | 3 (3, 4, 3) | 2 | 9 | 40 s |
| 4 | 2 | 12 | 4 (3, 2, 3, 4) | 6 | 11 | 50 s |
| 5 | 2 | 13 | 4 (2, 4, 4, 3) | 4 | 11 | 50 s |
| 6 | 2 | 15 | 4 (5, 3, 4, 3) | 4 | 13 | 50 s |
| 7 | 3 | 16 | 5 (4, 3, 3, 4, 2) | 4 | 15 | 55 s |
| 8 | 3 | 18 | 5 (5, 3, 3, 3, 4) | 1 | 18 | 55 s |
| 9 | 3 | 19 | 5 (3, 4, 4, 3, 5) | 1 | 17 | 55 s |
| 10 | 4 | 21 | 6 (4, 3, 3, 3, 5, 3) | 1 | 18 | 75 s |
| 11 | 4 | 22 | 6 (3, 4, 3, 4, 5, 3) | 1 | 18 | 75 s |
| 12 | 4 | 24 | 6 (5, 5, 3, 3, 4, 4) | 1 | 16 | 75 s |
| 13 | 5 | 26 | 7 (4, 5, 3, 3, 3, 4, 4) | 1 | 20 | 90 s |
| 14 | 5 | 28 | 7 (3, 3, 4, 5, 4, 5, 4) | 1 | 25 | 90 s |
| 15 | 5 | 30 | 8 (3, 5, 2, 4, 5, 4, 3, 4) | 1 | 27 | 100 s |

How the difficulty grows: more cells and pieces, and fewer ways to solve the figure (counted by an exact-cover solver); from level 8 every figure has one solution.
Each piece reaches the tray turned 1 to 3 rotation steps away from its place in the reference solution, so the player has to rotate it; only a piece that looks the same in every rotation arrives as it is. `tool/check-levels.mjs` enforces it.

- **Par moves** = pieces placed + the fewest rotation steps of the reference solution + half the pieces, rounded up, as room for mistakes (FIT-3, FIT-4).
- **Par time** = 14 s + 8 s per piece (+10 s at difficulty 4, +20 s at 5), rounded up to 5 s (FIT-3, FIT-5).

## Hexa Sort

| # | Difficulty | Goal (blocks of 10) | Colors | Stack size | Move thresholds (2★ / 3★) |
|---|---|---|---|---|---|
| 1 | 1 | 1 | 3 | 1–4 | 16 / 11 |
| 2 | 1 | 2 | 3 | 2–4 | 17 / 12 |
| 3 | 2 | 2 | 4 | 2–4 | 26 / 17 |
| 4 | 2 | 3 | 4 | 2–5 | 29 / 20 |
| 5 | 3 | 5 | 4 | 2–5 | 38 / 27 |
| 6 | 3 | 2 | 5 | 1–3 | 46 / 31 |
| 7 | 4 | 3 | 5 | 2–4 | 41 / 28 |
| 8 | 4 | 4 | 5 | 2–5 | 43 / 30 |
| 9 | 5 | 5 | 5 | 3–5 | 43 / 30 |
| 10 | 5 | 8 | 5 | 2–5 | 60 / 44 |

How the thresholds were set: `node tool/simulate-sort.mjs` plays each level 400 times with a greedy player (it tries every empty cell and keeps the best result), drawing the stacks exactly as the app does (SORT-8; the generator and its test vector are in [`docs/level-format.md`](../docs/level-format.md#how-the-tray-draws-a-stack)).
The 3★ threshold is the median number of moves of its winning games; the 2★ threshold is 1.3 times the 70th percentile, so most players earn 2 stars.
The greedy player wins every game of levels 1–4, 99% of level 5 and fewer as the levels go on (91%, 73%, 61%, 46% and 34% for levels 6–10); a person plans ahead, so these are upper bounds of the moves a good game needs.
Each level's seed is one the greedy player wins within the 3★ threshold; `tool/test/simulate-sort.test.mjs` checks it in CI, with the generator's test vector.

With SORT-8 every tile takes its color on its own, so stacks arrive more mixed than with one block per color. Six colors left a board of 19 cells almost unwinnable (the greedy player won 0–4% of the games), so the levels use at most five.

## Change a level

Edit its file and add 1 to `version`, so synced clients download it again (FR-14). Never change `levelId` or reuse a `number`.

Then run `npm run check:levels`. Every Hexa Sort level needs its own seed, so no two levels offer the same stacks. It checks every file against the schema and the rules of `docs/level-format.md`, the numbering and the difficulty order, and that every Hexa Fit level has a solution that covers its figure. It also runs before every push that touches a level and in CI.
