# Levels

The hand-designed levels of Hexa Fit (15, FR-46) and Hexa Sort (10, FR-55), one file per level in the format of [`docs/level-format.md`](../docs/level-format.md).
The app bundles these files (FR-04) and the API serves them (FR-23), so this folder is their single source.
Task document: [`odd/tasks/0003-hand-designed-levels.md`](../odd/tasks/0003-hand-designed-levels.md).

Difficulty grows from 1 to 5, three levels per step in Hexa Fit and two in Hexa Sort.

## Hexa Fit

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
| 1 | 1 | 1 | 3 | 1–4 | 15 / 10 |
| 2 | 1 | 2 | 3 | 2–4 | 17 / 11 |
| 3 | 2 | 2 | 4 | 2–4 | 24 / 16 |
| 4 | 2 | 3 | 4 | 2–5 | 25 / 17 |
| 5 | 3 | 5 | 4 | 2–5 | 34 / 24 |
| 6 | 3 | 2 | 5 | 1–3 | 42 / 29 |
| 7 | 4 | 3 | 5 | 2–4 | 37 / 25 |
| 8 | 4 | 4 | 5 | 2–5 | 41 / 28 |
| 9 | 5 | 5 | 5 | 3–5 | 41 / 28 |
| 10 | 5 | 8 | 5 | 2–5 | 56 / 41 |

How the thresholds were set: `node tool/simulate-sort.mjs` plays each level 400 times with a greedy player, drawing the stacks exactly as the app does (SORT-8; the generator and its test vector are in [`docs/level-format.md`](../docs/level-format.md#how-the-tray-draws-a-stack)).
The tray offers three stacks at a time and draws three more when the three are used (SORT-6, app task 0031), so the greedy player tries every offered stack on every empty cell and keeps the best result.
A cascade runs in the order of SORT-3: of the neighbors that touch the changed stack, the one with the smallest top block goes first, and the lowest cell breaks a tie.
The 3★ threshold is the median number of moves of its winning games; the 2★ threshold is 1.3 times the 70th percentile, at least the 3★ threshold + 2, so most players earn 2 stars.
The greedy player wins every game of levels 1–5 and fewer as the levels go on (99%, 90%, 82%, 73% and 67% for levels 6–10); a person plans ahead, so these are upper bounds of the moves a good game needs.
Each level's seed is one the greedy player wins within the 3★ threshold. When a level's seed no longer was, the simulator printed the first seed after it, not used by another level, that is; levels 1, 4, 6, 8 and 10 took that seed (1007, 1010, 1601, 1802, 2002).
`tool/test/simulate-sort.test.mjs` checks in CI the generator's test vector, that every seed is won within its 3★ threshold, and that running the simulation again gives the stored thresholds.

With SORT-8 every tile takes its color on its own, so stacks arrive more mixed than with one block per color. Six colors left a board of 19 cells almost unwinnable (the greedy player won 0–4% of the games), so the levels use at most five.

## Change a level

Edit its file and add 1 to `version`, so synced clients download it again (FR-14). Never change `levelId` or reuse a `number`.

Then run `npm run check:levels`. Every Hexa Sort level needs its own seed, so no two levels offer the same stacks. It checks every file against the schema and the rules of `docs/level-format.md`, the numbering and the difficulty order, and that every Hexa Fit level has a solution that covers its figure. It also runs before every push that touches a level and in CI.
