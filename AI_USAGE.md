# AI Usage Documentation

This file documents every significant use of AI tools in this repository, as the assignment requires (§7.2). The team is responsible for all code and documents, whether or not AI assisted them, and can explain every part of them.

## Tools

| Tool                              | Version / model                                                                                         | Role in the workflow                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Claude Code                       | 2.1.312 — Sonnet 5.5 (main session, exploration, verification, review), Opus (implementation sub-agent) | Coding agent in the terminal: exploration, test-first implementation, independent verification and design review. |
| Claude (claude.ai, agent session) | Configured model: Claude Opus 5.5                                                                       | Course research, requirement analysis, repository and tooling setup, documentation drafts.                        |
| Antigravity (Google)              | Claude Opus 5.5, Gemini 4 / Gemini 4 Neon                                                               | OpenAPI 3.1 contract authoring, CI validation setup, architecture decision drafting and cross-repo alignment.     |
| Antigravity                       | Claude Opus 5.5 (analysis & plan), Gemini 4 Neon (implementation & verification)                        | OpenAPI 3.1 contract authoring, ODD task documentation, ADR drafting and CI validation setup.                     |
| Context7 MCP                      | —                                                                                                       | Up-to-date library documentation (NestJS, Jest, Pact).                                                            |

## Workflow

The team works with **ODD (Organic Driven Development)** and requirement traceability ([ADR-0005](docs/adr/0005-workflow-odd-with-traceability.md)):

1. Requirements live in [docs/requirements.md](docs/requirements.md) with stable IDs.
2. Each substantial task has one document in [odd/tasks/](odd/tasks/), with specs linked to those IDs and a verbatim log of the prompts.
3. Claude Code delegates to sub-agents defined in [.claude/agents/](.claude/agents/): `odd-explore` (read-only mapping), `odd-worker` (bounded implementation, test first, no commits), `odd-verify` (independent verification per spec) and `architecture-reviewer` (independent design review).
4. Deterministic guardrails: git hooks (Conventional Commits and checks before push), Claude Code hooks (no commits on `main`, no force pushes or skipped hooks, format and analysis after each edit, a reminder to compact long sessions), CI on every pull request and a protected `main`.
5. A team member reviews every AI-assisted change in a pull request, and significant uses are logged below.

Project rules for agents: [AGENTS.md](AGENTS.md) and [CLAUDE.md](CLAUDE.md).

### What each entry records

- **One entry per significant AI use**, not one per prompt. The full prompts of a task stay in its task document in [odd/tasks/](odd/tasks/).
- **Prompt policy:** prompts that led to a design decision or exposed an AI error are quoted **verbatim**, in their original language. Routine prompts are summarized as a faithful paraphrase.
- **Verification:** each entry names the tests, commands or reviews that checked the AI's output.
- **Traceability:** each entry names its pull request. AI-assisted commits carry a `Co-Authored-By` trailer that names the model, so the history shows which commits had AI assistance.
- **Completion:** an entry is complete before its pull request is merged; no field stays pending. If something is still open, the entry says what and who closes it.
- **AI-generated content** (for example level definitions or seed data): the entry also states how many items were generated, how each one was checked and what was adjusted by hand.

## Usage log

<!-- Entries are added with the log-ai-usage skill. Newest last. -->

| Date                     | Entry                                                                                                                                                                                                       |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-10-27 to 2026-10-28 | [Project foundation: course analysis, repositories, tooling and documentation](#2026-10-27-to-2026-10-28--project-foundation-course-analysis-repositories-tooling-and-documentation-setup-no-task-document) |
| 2026-11-08               | [Professor's answers of 2026-11-05 applied to the requirements](#2026-11-08--professors-answers-of-2026-11-05-applied-to-the-requirements-docs-no-task-document)                                            |
| 2026-11-09               | [README and AI usage log adjusted after reviewing reference repositories](#2026-11-09--readme-and-ai-usage-log-adjusted-after-reviewing-reference-repositories-docs-no-task-document)                       |
| 2026-11-16               | [Level format for Hexa Fit and Hexa Sort](#2026-11-16--level-format-for-hexa-fit-and-hexa-sort-d3-oddtasks0002-level-formatmd)                                                                              |
| 2026-11-16               | [The 15 Hexa Fit and 10 Hexa Sort levels](#2026-11-16--the-15-hexa-fit-and-10-hexa-sort-levels-oddtasks0003-hand-designed-levelsmd)                                                                         |
| 2026-11-24               | [Level files checked in CI](#2026-11-24--level-files-checked-in-ci-oddtasks0004-level-checkmd)                                                                                                              |
| 2026-11-25               | [Accept the ADRs, with the module-first layout and ADMIN-only levels](#2026-11-25--accept-the-adrs-with-the-module-first-layout-and-admin-only-levels-oddtasks0005-accept-adrsmd-pr-22)                     |
| 2026-11-25               | [Requirements baseline](#2026-11-25--requirements-baseline-docs-no-task-document-pr-21)                                                                                                                     |
| 2026-11-25               | [Domain model rules without DDD](#2026-11-25--domain-model-rules-without-ddd-docs-no-task-document)                                                                                                         |
| 2026-11-28               | [Level fixes from the review of #19 and #20](#2026-11-28--level-fixes-from-the-review-of-19-and-20-oddtasks0004-level-checkmd)                                                                              |
| 2026-11-28               | [OpenAPI 3.1 contract and CI validator (D5)](#2026-11-28--openapi-31-contract-and-ci-validator-d5-oddtasks0006-openapi-contractmd-pr-25)                                                                    |
| 2026-11-28               | [Offline play and synchronization ADR (D6)](#2026-11-28--offline-play-and-synchronization-adr-d6-docs-no-task-document)                                                                                     |
| 2026-11-28               | [Cloud deployment provider ADR, D11](#2026-11-28--cloud-deployment-provider-adr-d11-docs-no-task-document-pr-28)                                                                                            |
| 2026-12-01               | [Hexa Sort levels retuned with the SORT-8 tray](#2026-12-01--hexa-sort-levels-retuned-with-the-sort-8-tray-oddtasks0003-hand-designed-levelsmd) |
| 2026-12-01               | [Client without value objects, tactical DDD in the API and the test rules](#2026-12-01--client-without-value-objects-tactical-ddd-in-the-api-and-the-test-rules-oddtasks0008-client-without-value-objectsmd-pr-29) |
| 2026-12-01               | [Bootstrap NestJS, src/shared/ Clean Architecture and quality gates](#2026-12-01--bootstrap-nestjs-srcshared-clean-architecture-and-quality-gates-oddtasks0001-bootstrap-nestjsmd) |
| 2026-12-03               | [Generic key-value result statistics (P-1) across OpenAPI, domain model and ER diagram](#2026-12-03--generic-key-value-result-statistics-p-1-across-openapi-domain-model-and-er-diagram-oddtasks0009-openapi-key-value-statsmd) |
| 2026-12-02               | [Pre-delivery documentation cleanup across ADRs, UML rules, README and AI usage log](#2026-12-02--pre-delivery-documentation-cleanup-across-adrs-uml-rules-readme-and-ai-usage-log-docs-no-task-document) |
| 2026-12-03               | [Prisma schema, PostgreSQL migration, idempotent seed, /health/ready and PGlite harness](#2026-12-03--prisma-schema-postgresql-migration-idempotent-seed-healthready-and-pglite-harness-oddtasks0010-database-prismamd) |
| 2026-12-03               | [Pure TypeScript AOP decorators over IUseCase](#2026-12-03--pure-typescript-aop-decorators-over-iusecase-oddtasks0011-aop-decoratorsmd) |

### 2026-10-27 to 2026-10-28 — Project foundation: course analysis, repositories, tooling and documentation (setup; no task document)

- **Author:** Eduard Velasco
- **Tool / model:** Claude (claude.ai agent session, configured model Claude Opus 5.5) with access to the course platform, GitHub and a cloud workspace; Claude Code 2.1.312 on Eduard's computer to install tools and verify the setup.
- **Task:** Read Module 7 of the course (assignment, architecture classes, readings); choose an AI workflow; create the organization's repositories with quality gates, agent rules, sub-agents, skills and hooks; write the requirement catalog, the proposed ADRs, the ODD template and the documentation skeletons (C-03, C-04, C-09, C-10, C-13, C-18).
- **Prompts (faithful paraphrase; originals in Spanish):**
  - "Access Module 7, download and analyze everything, convert it to Markdown if that saves tokens, and tell me how we should proceed before doing anything."
  - "Review my installed skills and plugins: which to use, which conflict, and what else we need for a professional result that fully meets the assignment."
  - "Analyze a classmate's agent kit and workflow (explore / worker / verify agents) and tell me what to adopt."
  - "Shouldn't the requirements, architecture, diagrams and use cases be decided by us, step by step? Redo it properly, ask me everything, assume nothing."
  - "Are you sure you classified functional, non-functional and constraints correctly, with the right wording and the required level of detail?"
  - "Keep a list of questions for the professor at all times: only real ambiguities he can settle, not team decisions."
- **Result:** The course material in Markdown, split by chapter; three repositories (client, API, private team workspace) with CI, commit and architecture checks, protected `main` and Dependabot; agent rules, ODD sub-agents, skills and hooks in both project repositories; a requirement catalog traced to the assignment; ADR-0000 to ADR-0005 as _Proposed_; ODD template and first task; README and documentation skeletons; questions for the professor as issues of the team workspace.
- **Team modifications:** Eduard stopped the first version and required that every architecture choice stay _Proposed_ until the team decides; that the repositories be recreated so the history starts clean with team authorship; that the work be split into small pull requests reviewed one by one; that the three repositories sit side by side in one project folder; that the agent kit be written in the team's own words; and that the requirement catalog be reclassified and rewritten.
- **Errors and corrections:**
  - The first commits were authored as the AI and had the attribution line glued to the subject — detected by Eduard; the repositories were recreated.
  - Proposed architecture was written as binding rules — detected by Eduard; marked _Proposed_.
  - The first folder layouts put the repositories inside the course folder and later nested them — detected by Eduard; replaced by three sibling repositories.
  - Nine requirements were labelled non-functional although they were design or verification constraints, and several rows bundled many requirements — detected after Eduard questioned the classification; the catalog was rewritten (one requirement per row, `shall` and EARS wording, ISO/IEC 25010 tags).
  - Commit bodies longer than 100 characters failed commitlint in CI — detected by the `commits` check; the pull request was recreated with wrapped messages instead of force-pushing.
  - Dependabot commits failed commitlint — detected in CI; commitlint now ignores Dependabot's sign-off line and updates are grouped.
- **Lessons:** Let the AI prepare infrastructure and drafts, but keep design decisions explicit, reviewed and recorded in ADRs. Review commit metadata, not only file contents. Ask the AI to check its own output against a named standard; it found real defects when asked.

### 2026-11-08 — Professor's answers of 2026-11-05 applied to the requirements (docs; no task document)

- **Author:** Eduard Velasco
- **Tool / model:** Claude (claude.ai agent session, configured model Claude Opus 5.5).
- **Task:** Review the automatic transcription of the team's meeting with the professor against its context, record each answer in the team's question tracker, and apply the confirmed answers to the requirement catalog, `AGENTS.md` and the affected ADRs (C-05, C-06, C-08, C-11, C-17, C-18, C-27 to C-33, FR-04, FR-12, FR-14, FR-15, NFR-02).
- **Prompts (faithful paraphrase; original in Spanish):**
  - "Here are the transcription and the audio of everything the professor told us in the meeting; the transcription has errors. Make every change needed, record those decisions and arrange the next steps, very professionally, without inventing anything."
- **Result:** A revised transcription with the doubtful passages marked for the team to check against the audio; seventeen answered questions closed with the professor's words; new constraints C-28 to C-33 and FR-15; updated C-05, C-06, C-08, C-11, C-17, C-18, C-27, FR-04, FR-12, FR-14 and NFR-02.
- **Team modifications:** Reviewed and merged in PR #13; the catalog was later promoted to _Baseline_ after team review in PR #21.
- **Errors and corrections:** The AI could not run speech recognition on the audio in its environment, so it corrected the existing transcription from context instead of producing a new one, and listed the passages a person must check by listening (for example, whether the AOP answer refers only to the aspect).
- **Lessons:** Quote the professor's exact words next to each decision, and keep the AI's interpretation in a separate column, so the team can tell what was said from what was inferred.

### 2026-11-09 — README and AI usage log adjusted after reviewing reference repositories (docs; no task document)

- **Author:** Eduard Velasco
- **Pull request:** #14, paired with hexablock-app #15
- **Tool / model:** Claude Code (VS Code extension), model Claude Opus 5.5.
- **Task:** Compare the reference repositories from the previous semester that the course shared with this project's documents and with this semester's assignment, then apply the README and AI usage changes the team approved (C-09, C-10, C-18).
- **Prompts (faithful paraphrase; originals in Spanish):**
  - "Analyze in depth the reference repositories the professor sent and compare them with what the team has or plans. Describe each topic with evidence, classify each finding, and list proposed changes for the README and AI_USAGE.md and points for the team to review. Do not copy text or code from those repositories, do not invent, and do not assume something is right because they did it."
  - "I approve everything in the first list; make the pull requests."
- **Result:** An internal comparison kept in the team workspace (not in this repository) and, in this pull request: a "Must not depend on" column in the architecture table, the endpoint table columns, the _Why Decorator_ note, and the _Deployment_ and _Team_ sections of the README; the "What each entry records" rules, the entry index and the running error table in this file; the _Verification_ field and the completion rule in the `log-ai-usage` skill, the pull request template and `CONTRIBUTING.md`.
- **Team modifications:** Eduard reviewed the proposed changes and approved them; the design points the comparison raised were left for the team to decide in the ADRs and design tasks.
- **Errors and corrections:** None detected in this change.
- **Verification:** Each edit was applied by exact text replacement that fails if the original text is not found once; the diff was reviewed in the pull request, and commitlint and CI run on it.
- **Lessons:** Reference projects help with documentation and process, but every finding was checked against this semester's assignment before adopting it; none of them had a generic engine to learn from.

### 2026-11-16 — Level format for Hexa Fit and Hexa Sort (D3, [odd/tasks/0002-level-format.md](odd/tasks/0002-level-format.md))

- **Author:** Valentina Maza
- **Tool / model:** Claude (claude.ai agent session, configured model Claude Opus 5.5).
- **Task:** Draft the level format that the rules of `hexablock-app` #13 leave to D3: one JSON Schema for both variants, one example per variant and the rules the schema cannot check (FR-04, FR-14, FR-23, FR-40, NFR-02, NFR-05).
- **Prompts (faithful paraphrase; original in Spanish):**
  - "OK, done. Can't we keep going?" (after setting up Flutter, with D3 as the next task of the plan)
- **Result:** `docs/level-format.md`, `docs/schemas/level.schema.json` and two example levels. Checked with Ajv 8 and a script for the geometric rules: both examples valid, nine invalid variants rejected.
- **Team modifications:** Reviewed and merged in PR #18; `version` rules were refined in PR #22 and SORT-8 tray details were added in PR #30.
- **Errors and corrections:** None found yet.
- **Lessons:** Let the rules document say _what_ a level needs and keep the format to _how_; then each field traces to a rule.

### 2026-11-16 — The 15 Hexa Fit and 10 Hexa Sort levels ([odd/tasks/0003-hand-designed-levels.md](odd/tasks/0003-hand-designed-levels.md))

- **Author:** Valentina Maza
- **Tool / model:** Claude (claude.ai agent session, configured model Claude Opus 5.5). The professor allows generating levels with AI if it is recorded (meeting of 2026-11-05, answer 18).
- **Task:** Design the levels the assignment asks for (FR-46, FR-55) in the format of task 0002, with progressive difficulty.
- **Prompts (faithful paraphrase; original in Spanish):**
  - "Yes!!" (answering the offer to design the 15 Hexa Fit and 10 Hexa Sort levels now, each Hexa Fit level with a solution checked by a script)
- **Result:** 25 level files, a summary and a preview in `levels/`. Hexa Fit: candidates generated, their solutions counted with an exact-cover solver, one picked per level (unique solution from level 8). Hexa Sort: a simulator of SORT-1 to SORT-5 with a greedy player, 400 games per level, set the thresholds and checked that each level can be won.
- **Team modifications:** Reviewed and merged in PR #19; Eduard's follow-up review fixes were applied in PR #24 and Hexa Sort levels were retuned with SORT-8 in PR #30.
- **Errors and corrections:** The first Hexa Fit draft made the player rotate pieces up to 5 steps and jumped from many solutions to one at level 5; detected in the generator's report; pieces now arrive 1 to 3 steps away, and the solution count falls more gradually (levels 5–7 have about 4 solutions).
- **Lessons:** Generate many candidates and choose by a measurable criterion (solution count, simulated win rate) rather than designing one level at a time; the numbers make "progressive difficulty" checkable.

### 2026-11-24 — Level files checked in CI ([odd/tasks/0004-level-check.md](odd/tasks/0004-level-check.md))

- **Author:** Valentina Maza
- **Tool / model:** Claude (claude.ai agent session, configured model Claude Opus 5.5).
- **Task:** Turn the level checks of tasks 0002 and 0003 into a repository tool that runs in CI and before a push (FR-23, FR-43, C-13).
- **Prompts (faithful paraphrase; original in Spanish):**
  - "Yes" (answering the offer to put the level check in the repository and CI).
- **Result:** `tool/check-levels.mjs` with nine invalid fixtures, `npm run check:levels`, a CI step and a pre-push command.
- **Team modifications:** Reviewed by Eduard Velasco and merged in PR #20; follow-up fixes from Eduard's review (broken-JSON handling, solved-piece rotation, and unique-seed validation) were added in PR #24.
- **Errors and corrections:** None found.
- **Verification:** the 27 files pass; breaking one Hexa Fit solution and one Hexa Sort difficulty makes the check fail; each fixture fails for its own rule.
- **Lessons:** A check that was only run once in a chat is not evidence for the future; a check in CI with fixtures that must fail keeps proving itself.

### 2026-11-25 — Domain model rules without DDD (docs; no task document)

- **Author:** Eduard Velasco
- **Pull request:** this pull request, paired with the `docs/domain-model-without-ddd` pull request of hexablock-app
- **Tool / model:** Claude Code (VS Code extension), model Claude Opus 5.5.
- **Task:** Add the domain modeling rules the team keeps, without DDD tactical patterns, before the API's domain model (D4) is written (C-05, C-32, NFR-03).
- **Prompts (faithful paraphrase; originals in Spanish):**
  - "Read task 0005 and the change plan of 2026-11-24 (sections 1, 2.3 and 2.9). Without asking me between steps, and stopping only if something contradicts the assignment: finish T7 in api #22 and push; do the api half of the `docs/domain-model-without-ddd` pair with its pull request open; when api #21 merges, resolve the `AI_USAGE.md` conflict in api #22. Follow AGENTS.md. Do not merge anything."
- **Result:** A _Domain model_ subsection in `AGENTS.md` §4 (one name per concept, behavior with its data, no setters, read-only getters, value objects, classes with identity, Prisma models outside the model, and a table of roles without DDD); a _Stereotypes and UML style_ section in `docs/diagrams/README.md` with two stereotypes and read-only values drawn as `{readOnly}` attributes; a _Domain model_ question in the `architecture-reviewer` agent. The wording mirrors the app half, with the API's own examples.
- **Team modifications:** The team decided on 2026-11-13 to leave DDD out and on 2026-11-24 to allow read-only getters; the AI wrote the text from those decisions and the change plan. The API keeps the rule "no setters, changes only through named operations" and leaves out the app's rules for immutable game state, Memento, the random generator and Observer, which no API requirement needs. The team reviews the wording in this pull request.
- **Errors and corrections:** None detected in this change.
- **Verification:** The cited chapters were checked in the team's library before citing them (Martin 2017, ch. 20; Esposito 2024, ch. 6). Every edit replaced text found exactly once; the diff was reviewed, and commitlint and CI run on it.
- **Lessons:** A rule set is easier to defend when each rule names the requirement it serves. The DDD rules of api #15 were reverted before api #14 merged, so they never reached `main`; this entry records the rules that replace them.

### 2026-11-25 — Accept the ADRs, with the module-first layout and ADMIN-only levels ([odd/tasks/0005-accept-adrs.md](odd/tasks/0005-accept-adrs.md), PR #22)

- **Author:** Eduard Velasco
- **Tool / model:** Claude Code 2.1.321 — Claude Opus 5.5 for orchestration and the documents; the `odd-worker` sub-agent for the architecture scripts and their tests; the `odd-verify` sub-agent for the verdict per spec.
- **Task:** Accept ADR-0001 to ADR-0005 with the team's decisions of 2026-11-24, write ADR-0006 (ADMIN-only level changes), fix the `version` rule of the level format, and teach the architecture check the module-first layout (C-05, C-22, C-26, C-29, FR-14, FR-21, FR-23, NFR-03, NFR-06).
- **Prompts (faithful paraphrase; original in Spanish, verbatim in the task document):**
  - "Continue with phase 0 of the API, following the change plan of 2026-11-24 … the API branches of `docs/requirements-baseline` (2.8) and `docs/accept-adrs` (2.9, which includes ADR-0003 by modules and the `version` text of the format), with the pull requests open. Follow AGENTS.md. Do not merge anything."
- **Result:** The ADR texts, ADR-0006, `AGENTS.md` §3, the `version` text of `docs/level-format.md` and the schema, and the rule paths with `*`, a module-boundary rule and tests of the two scripts with `node:test`.
- **Verification:** `node --test "tool/test/*.test.mjs"` (18 tests; 13 failed before the scripts changed), `node tool/check-architecture.mjs`; the ADR texts compared with the change plan.
- **Team modifications:** Eduard Velasco, Ali Dahouk, and Valentina Maza reviewed the ADRs and merged PR #22.
- **Errors and corrections:** The AI first cited "issue #5" as if it were in this repository; the issue that ADR-0006 answers is in the team workspace, and the reference was corrected before the commit.
- **Lessons:** Check every chapter and issue a document cites before citing it; a wrong reference in an Accepted ADR is hard to fix later.
-

### 2026-11-25 — Requirements baseline (docs; no task document; PR #21)

- **Author:** Eduard Velasco
- **Tool / model:** Claude Code 2.1.321 — Claude Opus 5.5. The requirements for the optional account (FR-11, FR-12, FR-20, FR-21) and usability (NFR-07) originate in the team's requirements specification, which a teammate drafted with Gemini; the team reviewed that draft critically on 2026-11-24 before anything entered this catalog.
- **Task:** Turn the catalog into the _Baseline_ with the decisions the team took on 2026-11-10, 2026-11-11 and 2026-11-24 (C-05, C-09, C-17, C-19, C-25, FR-11, FR-12, FR-16 to FR-21, FR-23, FR-25, FR-53, NFR-06, NFR-07).
- **Prompts (faithful paraphrase; original in Spanish):**
  - "Continue with phase 0 of the API, following the change plan of 2026-11-24 (sections 1, 2.2, 2.3, 2.8 and 2.9), without asking me between steps: … the API branches of `docs/requirements-baseline` (2.8) and `docs/accept-adrs` (2.9), with the pull requests open. Follow AGENTS.md. Do not merge anything."
- **Result:** The catalog changes listed in its revision history row of 2026-11-25. The change plan of the team's workspace gave the content of each row; the AI wrote the English text and checked each requirement against the plan and the specification's table of quality requirements.
- **Verification:** each changed row compared with the change plan and with the specification's table of quality requirements (RS-01 to RS-13); commitlint and the pre-push checks.
- **Team modifications:** Eduard Velasco, Ali Dahouk, and Valentina Maza reviewed the catalog and merged PR #21 as _Baseline_.
- **Errors and corrections:** None detected yet.
- **Lessons:** Write each decision with its ID and reason before asking the AI to edit the catalog; the edit is then a translation, not a design step.

### 2026-11-28 — Level fixes from the review of #19 and #20 ([odd/tasks/0004-level-check.md](odd/tasks/0004-level-check.md))

- **Author:** Valentina Maza
- **Tool / model:** Claude (claude.ai agent session, configured model Claude Opus 5.5).
- **Task:** Apply Eduard's non-blocking review of #19 and #20: Hexa Fit pieces that reached the tray already solved, two pairs of Hexa Sort levels with the same seed, and a level check that crashed on a broken JSON file.
- **Prompts (faithful paraphrase; original in Spanish):**
  - The team's messages with Eduard's review, pasted with no other request.
- **Result:** 9 Hexa Fit levels with the piece turned 1–3 steps and their par moves recomputed; levels 6 and 9 of Hexa Sort with a new seed won by the simulator within the 3★ threshold; all 11 levels at `version` 2. The check now reports a broken file once and goes on, and enforces both rules; a broken-JSON fixture added.
- **Team modifications:** Reviewed by Eduard Velasco and merged in PR #24 with the 9 Hexa Fit level fixes, Hexa Sort seed updates, and CI validator improvements.
- **Errors and corrections:** The generator of task 0003 counted rotation steps but did not check that a piece symmetric under 180° ends up different from its solved position — detected by Eduard's review; fixed in the levels and now checked in CI. The seed search started at `1000 + number` and could land on the next level's seed — detected by the same review; the check now rejects repeated seeds.
- **Verification:** `node tool/check-levels.mjs` passes; putting back the old level 7, a repeated seed or a broken file each makes it fail with one clear line.
- **Lessons:** Every review finding became a rule in CI, so it cannot come back.

### 2026-11-28 — Domain model, PostgreSQL data model and ER diagram, D4 ([odd/tasks/0007-data-model.md](odd/tasks/0007-data-model.md), PR #27)

- **Author:** Ali Dahouk
- **Tool / model:** Antigravity agent — Claude Opus 5.5 (initial D4 draft) and Gemini 4 Neon (T6 PNG export, visual polish and contract verification).
- **Task:** Write `docs/domain-model.md` (domain classes per module without DDD building blocks, glossary, tables, constraints and indexes for RANK-1, RANK-2, RANK-3 and `updatedAfter`) and produce the ER diagram (`docs/diagrams/er-diagram.puml` and `docs/diagrams/er-diagram.png`).
- **Prompts (faithful paraphrase; original in Spanish, verbatim in the task document):**
  - "Work on `hexablock-api`, branch `docs/data-model`, task D4. Read only `AGENTS.md`, the requirements, ADR-0002/3/4/6, the diagrams README, the task template, the contract (D5) and the offline-sync ADR (D6) from their branches without merging them, the plan and the architecture document. Present a short plan and wait for approval. Everything in English; never copy text from the workspace."
  - "1 approved, 2 a, 3 deliver only the .puml if you cannot use the PlantUML extension. Do D4."
  - "Finish the pending tasks of D4."
- **Result:** The domain model of `shared`, `accounts`, `progress` and `levels`; the glossary; five tables with one owner module each; the leaderboard queries and their indexes; the ER diagram source and its 2x (`dpi 192`) PNG export rendered via Kroki PlantUML and embedded in `docs/domain-model.md`; a new row in `docs/diagrams/README.md`. The proposal of tables and indexes in the team's architecture document (`hexablock-workspace/docs/proyecto/das.md`, §2.1, reviewed by the team on 2026-11-24) was the starting point; the AI wrote the English text and fixed what that document left open.
- **Decisions taken in the session (Ali Dahouk):** leaderboards ask `accounts` for usernames and `levels` for the level ids of a variant through their `index.ts`, never with a SQL join to another module's table; the result metrics per variant come from the level-schema validator (`LevelResultRules`), not from new columns in `games`.
- **Changes against the architecture document:** `email` is `VARCHAR(254)` as in the contract (not 255); `username` is unique on `lower(username)` because the contract asks for case-insensitive uniqueness; `level_progress` has a composite primary key instead of only a unique key; an extra index `levels (updated_at)` for a level sync without `gameId`; RANK-3 filters by the level ids of the variant instead of joining `levels`.
- **Verification:** `node tool/check-architecture.mjs`, `node tool/check-test-names.mjs`, `node tool/check-coverage.mjs`, `node tool/check-levels.mjs` and `node --test "tool/test/*.test.mjs"`; each table, rule and leaderboard example compared with `docs/openapi.yaml` and ADR-0008 on their branches; visual inspection of `docs/diagrams/er-diagram.png`.
- **Team modifications:** Eduard Velasco and Valentina Maza reviewed PR #27 and requested changes across two rounds on 2026-12-01 and a final polish on 2026-12-02, all applied: (1) Eduard (round 1) — removed `ProgressMerger` and the `Domain class` role, moving merge behavior into `PlayerProgress.mergeWith(incoming)` ("Behavior lives with its data", `AGENTS.md` §4), and moved `PageRequest` (`src/shared/application/`) plus `Rank`, `EndlessLeaderboardEntry`, `LevelLeaderboardEntry` and `LevelBasedLeaderboardEntry` (`src/modules/progress/application/`) from `domain/` to `application/` (keeping `isBetterThan` in `domain/`); (2) Eduard (PR #29 / ADR-0009 alignment after merging `origin/main`) — updated `docs/domain-model.md` §1–§2 and `S1` of task 0007 to tactical DDD without strategic DDD (`Aggregate root`, `Entity`, `Value object`, `Strategy`; aggregates `UserAccount`, `PlayerProgress`, `LevelDefinition` with one repository per aggregate and identity references) and clarified `Game` as a read-only catalog entity in `levels`; (3) Valentina — replaced `SELECT … FOR UPDATE` with `pg_advisory_xact_lock(hashtext($1 || ':' || $2))` on `(user_id, game_id)` in §4.2 to serialize concurrent first syncs (with the corresponding concurrent integration test), added the PR #24 non-symmetric solved-orientation rule to `HexaFitLevelValidator`, and documented cross-level Hexa Sort `seed` uniqueness checked in `CreateLevelUseCase`/`UpdateLevelUseCase` via `LevelSchemaValidator.uniquePayloadKey(document)` + `LevelRepository` alongside CI; (4) Eduard (2026-12-02) — clarified `Game` in §1 as a read-only catalog entity outside every aggregate read through `GameCatalogReader`, distinguished `GameCatalogReader` (`levels`) from `GameCatalog` (`progress`) in §1 and §3, and completed the advisory-lock lead-in sentence in §4.2.
- **Errors and corrections:** The first plan placed the read of the architecture document only in its sections 3 and 5.c; the plan of D4 points to "decision 22", which is section 2.1, so the agent read that section too and said so before writing. The merge order of RANK-1 does not decide between two Hexa Sort results that differ only in the informative score, which would break commutativity; `score` DESC was added as the last criterion of the merge only, never of a leaderboard. Visual inspection of the first PNG export caught overlapping relationship labels on the `progress` package border and a `*` legend mark instead of PlantUML's rendered `•`; switching to `linetype polyline` with wider spacing and updating the legend fixed both. In PR #27 review, Eduard caught that introducing a separate stateless `ProgressMerger` with a fourth `Domain class` role contradicted "Behavior lives with its data" (anemic split) and that pagination and leaderboard entry types belong in `application/` rather than `domain/`, and Valentina caught that `SELECT … FOR UPDATE` does not lock non-existent rows on a concurrent first sync and that the PR #24 level rules needed explicit placement in §2.4.
- **Lessons:** Checking the merge rule for commutativity against every optional field found a gap the ADR text did not show; write the property next to the rule, not only in the tests. Always inspect exported diagram PNGs visually to catch overlapping labels before opening a PR.

### 2026-11-28 — OpenAPI 3.1 contract and CI validator (D5, [odd/tasks/0006-openapi-contract.md](odd/tasks/0006-openapi-contract.md), PR #25)

- **Author:** Ali Dahouk
- **Tool / model:** Antigravity — Claude Opus 5.5 for reading the sources, identifying contradictions and drafting the plan; Gemini 4 Neon for writing the ODD task, `docs/openapi.yaml`, `redocly.yaml`, CI integration and running local verification.
- **Task:** Complete design task D5 before NestJS scaffolding: create `odd/tasks/0006-openapi-contract.md`, write the full OpenAPI 3.1 contract in `docs/openapi.yaml` (auth, progress sync, global and per-level leaderboards under RANK-1..RANK-3, public/ADMIN level endpoints referencing `docs/schemas/level.schema.json`, FR-25 envelopes, Bearer JWT security and examples), and add an automated OpenAPI validator to `package.json` and `.github/workflows/ci.yml` (FR-20 to FR-25, NFR-02, NFR-06, C-08, C-13, C-22, C-26, ADR-0004, ADR-0006). Consulted the team's consolidated `ers.md` (§4, §5, §8) and `das.md` (§2.1, §5.c, §9) reviewed on 2026-11-24 alongside `hexablock-api`'s authoritative docs (`AGENTS.md`, `docs/requirements.md`, ADR-0004, ADR-0006, `docs/level-format.md`, `docs/schemas/level.schema.json`) and `hexablock-app/docs/game-rules.md`.
- **Prompts (faithful paraphrase; original in Spanish, recorded in the task log):**
  - "Work in `hexablock-api` on branch `docs/openapi-contract` for task D5: read the listed repository files plus `ers.md` (§4, §5, §8) and `das.md` (§2.1, §5.c, §9), flag any contradiction in favor of `hexablock-api`, present a brief plan first, and after approval create `odd/tasks/0006-openapi-contract.md`, `docs/openapi.yaml` (OpenAPI 3.1), the OpenAPI CI validator and the `AI_USAGE.md` entry without committing or touching `main`."
  - "Follow that plan: use the ERS response envelope for C1, read the additional reference files, and choose the best JWT policy for 3b based on the project."
- **Result:** `odd/tasks/0006-openapi-contract.md` (specs S1–S10 and all D5 contract decisions), `docs/openapi.yaml` (OpenAPI 3.1.0 with 9 operations across Auth, Progress, Leaderboards and Levels, `$ref` to `./schemas/level.schema.json`, strict `additionalProperties: false` schemas, and request/response examples for every operation), `redocly.yaml` (`recommended-strict` with example validation), `@redocly/cli` (`^2.84.0`) and `check:openapi` in `package.json`, the `OpenAPI contract` step in `.github/workflows/ci.yml`, the `pre-push` OpenAPI hook in `lefthook.yml`, and the `API Overview` endpoint table and contract links in `README.md`.
- **Team modifications:** Ali reviewed the contradiction report (C1–C3) and D5 proposals before any file was written, confirmed the ERS success/error envelope over RFC 9457, authorized the extra reads (`docs/schemas/examples/`, `LICENSE`, `hexablock-app/docs/game-rules.md`), and delegated the JWT TTL choice (7-day Bearer JWT without refresh token to fit an offline-first mobile app). Reviewed and merged in PR #25 (`docs/openapi-contract`).
- **Errors and corrections:**
  - The initial `package.json` script passed `--fail-on-warning`, which `@redocly/cli` v2.84.0 does not support — caught on the first `npm run check:openapi` run; replaced with `extends: [recommended-strict]` in `redocly.yaml`.
  - One YAML description contained an unquoted `Authorization: Bearer` colon sequence — caught by Redocly's YAML parser; wrapped in single quotes.
  - Redocly's `no-invalid-media-type-examples` rule injects synthetic `unevaluatedProperties: false` into JSON Schema 2020-12 `if/then` branches inside `level.schema.json` — caught by `npm run check:openapi`; fixed by setting `allowAdditionalProperties: true` in `redocly.yaml` (while keeping explicit `additionalProperties: false` in every schema).
- **Verification:** `npm run check:openapi` (`docs/openapi.yaml` valid in 63 ms, 0 errors, 0 warnings), `node tool/check-architecture.mjs` (OK), `node tool/check-test-names.mjs` (OK), `node tool/check-levels.mjs` (27 valid files, 10 invalid fixtures rejected).
- **Lessons:** Referencing `docs/schemas/level.schema.json` directly via `$ref` keeps a single source of truth for levels and immediately surfaces JSON Schema 2020-12 / OpenAPI 3.1 tooling interactions in CI before any backend code is written.

### 2026-11-28 — Offline play and synchronization ADR (D6, docs; no task document)

- **Author:** Ali Dahouk
- **Pull request:** #26, paired with hexablock-app #28
- **Tool / model:** Antigravity (Google), model Gemini 4.
- **Task:** Draft the paired Architecture Decision Record for offline play, server-side progress merge, client timestamps with future-date rejection, incremental level download, and guest-to-account / `401` session handling (`docs/adr/0008-offline-sync.md`, leaving `0007` free for D11), aligned with the D5 OpenAPI contract (`origin/docs/openapi-contract:docs/openapi.yaml`) and `docs/requirements.md` (C-05, C-22, C-24, C-26, FR-04, FR-11 to FR-15, FR-20 to FR-23, FR-25, NFR-02, NFR-03, NFR-05, NFR-06).
- **Prompts (faithful paraphrase; originals in Spanish):**
  - "Work on deliverable D6 — paired offline play and synchronization ADR in `hexablock-api` (`0008-offline-sync.md`, leaving `0007` free for D11) and `hexablock-app` (`0009-offline-sync.md`) on branch `docs/offline-sync-adr` from `main`. Read only the specified sources (including D5 `openapi.yaml` from `origin/docs/openapi-contract` without merging it), present a brief plan with the files and key ADR decisions first, wait for approval, do not commit or touch `main`, and run `tool/` checks in both repositories when done."
  - "estado proposed de que ?" / "si" (clarification and approval of `Proposed` ADR status and plan).
  - "Apply Eduard's review of D6 PRs (`hexablock-api` #26 and `hexablock-app` #28) on `docs/offline-sync-adr` keeping both ADRs `Proposed`: replace `ProgressMerger` with `PlayerProgress.mergeWith` (D4 #27), separate `PlayerProgress.mergeWith` vs `PlayerProgress.fromSubmission` + `ClockSkewTolerance` test responsibilities, note `LevelResult.isBetterThan` final `score` tie-break for commutativity, update *Team modifications* in `AI_USAGE.md`, run `tool/` checks, commit, and push."
- **Result:** Created `docs/adr/0008-offline-sync.md` in `Proposed` status using `docs/adr/0000-template.md`, covering local storage and sync triggers (paired with `hexablock-app` ADR-0009), server-only commutative/idempotent merge in `PlayerProgress.mergeWith` (`PUT /api/v1/progress/sync`, `RANK-1`, and `LevelResult.isBetterThan` breaking final ties by `score`), device timestamps validated in `PlayerProgress.fromSubmission` with `ClockSkewTolerance` (> 5-minute server-side rejection), incremental level sync (`GET /api/v1/levels?updatedAfter=...` with server-issued `data.syncedAt` and `updatedAt >= updatedAfter`), and guest-to-account transition plus `401` handling without losing local data.
- **Team modifications:** Ali reviewed and approved the plan and confirmed `Proposed` status before files were written. On 2026-12-01, Eduard Velasco reviewed PR #26 and requested aligning the merge operation name with D4 (`PlayerProgress.mergeWith` instead of `ProgressMerger`), separating test responsibilities between `PlayerProgress.mergeWith` and `PlayerProgress.fromSubmission` (`ClockSkewTolerance`), and stating `score` as the final tie-breaker in `LevelResult.isBetterThan` for commutativity; all changes were applied on `docs/offline-sync-adr` and PR #26 was merged into `main` (ADR-0008 remains `Proposed` pending final team acceptance).
- **Errors and corrections:**
  - The first draft named the merge component `ProgressMerger` and grouped future-date rejection tests with merge tests instead of aligning with D4 (#27)'s `PlayerProgress.mergeWith` and `PlayerProgress.fromSubmission` (`ClockSkewTolerance`), and omitted `LevelResult.isBetterThan`'s final `score` tie-breaker — caught by Eduard's review of PR #26 and fixed in `docs/adr/0008-offline-sync.md`.
  - A prior follow-up commit reformatted existing Markdown tables in `AI_USAGE.md` — restored to the original table formatting from commit `a4191d7`.
- **Verification:** Cross-checked all endpoint paths, schemas, error codes, `syncedAt` cursor semantics, 5-minute skew threshold, and 7-day JWT lifetime directly against `origin/docs/openapi-contract:docs/openapi.yaml`, `docs/requirements.md`, and ADR-0004/ADR-0006; ran `node tool/check-architecture.mjs`, `node tool/check-test-names.mjs`, `node tool/check-levels.mjs`, and `node --test "tool/test/*.test.mjs"`.
- **Lessons:** Reading the D5 OpenAPI contract directly from its remote branch without merging it kept the ADR branch cleanly rooted on `main` while preventing any drift between contract details (`syncedAt`, 5-minute skew, 7-day JWT, error codes) and architectural decisions.
### 2026-11-28 — Cloud deployment provider ADR, D11 (docs; no task document; PR #28)

- **Author:** Ali Dahouk
- **Pull request:** #28
- **Tool / model:** Antigravity agent — Gemini 4 Neon. The deployment requirements and environment baseline originate in the team's architecture document (`hexablock-workspace/docs/proyecto/das.md`, §8, originally drafted with Gemini and critically reviewed by the team on 2026-11-24).
- **Task:** Write ADR-0007 (`docs/adr/0007-deployment-provider.md`) for deliverable D11 in _Proposed_ status (leaving `0008` free for D6), selecting a free cloud hosting provider for the single-service NestJS API and a free managed PostgreSQL database, documenting HTTPS-only delivery, inactivity/spin-down behavior, `main` deployment with Prisma migrations and idempotent seeding, production environment variables, contract-documented health endpoints, `hexablock-app` base URL configuration and an alternatives comparison table (C-28, C-29, C-31, FR-25, NFR-02, NFR-06).
- **Prompts (faithful paraphrase; originals in Spanish):**
  - "Work on `hexablock-api`, creating branch `docs/deployment-provider` from `main`, task D11 (`docs/adr/0007-deployment-provider.md`). Read only `AGENTS.md`, `docs/requirements.md` (C-28, C-29, C-31, NFR-02, NFR-06), `docs/adr/0000-template.md`, `0002-nestjs-and-postgresql.md`, `PLAN.md` (§3 Phase 1 D11 and Phase 2) and `das.md` (§8). Present a brief plan with the recommended provider, alternatives and ADR structure, and wait for approval before editing. Add the `AI_USAGE.md` entry citing `das.md` reviewed on 24-nov, and run the `tool/` checks when done."
  - "I approve the plan."
  - "Apply Eduard's PR #28 review changes on `docs/deployment-provider` keeping ADR-0007 `Proposed`: make the external keep-alive monitor on `/health` mandatory from delivery until grading ends; require a client HTTP timeout > 30–50 s or retry in `hexablock-app` (linked to `hexablock-app` ADR-0009); state explicitly that `/health` and `/health/ready` will be added to `docs/openapi.yaml` under `/api/v1` with FR-25 envelopes (ADR-0004); prioritize running `prisma migrate deploy` and `npm run seed` in a GitHub Actions job after CI instead of Render's `startCommand`; add the verification date (`2026-11-28`) to Neon's free-tier figures; update *Team modifications* in `AI_USAGE.md`, run `tool/` checks, commit and push."
- **Result:** Created `docs/adr/0007-deployment-provider.md` in _Proposed_ status recommending Render (Free Web Service) + Neon (Free managed PostgreSQL, limits verified `2026-11-28`), with a six-option alternatives table, GitHub Actions post-CI migration and idempotent seeding (`prisma migrate deploy` and `npm run seed` updating levels only on a strictly greater `version`) followed by a Render deploy hook, production environment variable catalog, contract-documented `GET /api/v1/health` (database-free liveness with mandatory external keep-alive from delivery through grading) and `GET /api/v1/health/ready` (readiness) using FR-25 envelopes, and `--dart-define=API_BASE_URL=...` plus cold-start timeout/retry alignment (`hexablock-app` ADR-0009).
- **Verification:** `node tool/check-architecture.mjs`, `node tool/check-test-names.mjs`, `node tool/check-coverage.mjs`, `node tool/check-levels.mjs` and `node --test "tool/test/*.test.mjs"` run locally on `docs/deployment-provider`, plus review against `docs/adr/0000-template.md`, `docs/adr/0004-contract-first-generic-gameid-model.md`, `origin/docs/openapi-contract:docs/openapi.yaml`, `docs/requirements.md` and `das.md` §8 (reviewed 2026-11-24).
- **Team modifications:** Ali reviewed and approved the plan before files were written. On 2026-12-01, Eduard Velasco reviewed PR #28 with two blocking findings (making the external keep-alive monitor mandatory from delivery until the end of grading plus requiring a `hexablock-app` HTTP timeout > 30–50 s or retry linked to `hexablock-app` ADR-0009; explicitly committing to add `GET /api/v1/health` and `GET /api/v1/health/ready` to `docs/openapi.yaml` with FR-25 envelopes per ADR-0004) and two accepted suggestions (running `prisma migrate deploy` and `npm run seed` in a GitHub Actions post-CI job rather than Render's `startCommand`, and dating Neon's free-tier quotas as verified `2026-11-28`); all changes were applied on `docs/deployment-provider` and PR #28 was merged into `main` (ADR-0007 remains `Proposed` pending final team acceptance).
- **Errors and corrections:**
  - Replaced escaped currency symbols in the alternatives table with `USD` notation for clean Markdown rendering across viewers.
  - The initial draft left the external keep-alive monitor optional ("may ping"), did not tie health endpoints to `docs/openapi.yaml` / `/api/v1` / FR-25 envelopes, ran migrations and seeding inside Render's `startCommand` (adding startup overhead to cold starts), and omitted the verification date on Neon's free-tier limits — all caught by Eduard Velasco's review of PR #28 and fixed on `docs/deployment-provider`.
- **Lessons:** Pairing a free web host (Render) with a separate serverless PostgreSQL provider (Neon) requires keeping `GET /api/v1/health` free of SQL queries so the mandatory keep-alive monitor keeps Render warm without exhausting Neon's monthly compute hours, while keeping migrations and seeding in CI avoids penalizing cold-start latency. Every infrastructure probe must still respect the contract-first and envelope rules (ADR-0004, FR-25).
### 2026-12-01 — Hexa Sort levels retuned with the SORT-8 tray ([odd/tasks/0003-hand-designed-levels.md](odd/tasks/0003-hand-designed-levels.md))

- **Author:** Valentina Maza
- **Tool / model:** Claude (claude.ai agent session, configured model Claude Opus 5.5).
- **Task:** The app's domain model (hexablock-app #30, §9) fixes how the tray draws a stack (SORT-8) and gives a test vector. The 10 Hexa Sort levels had been tuned with the simulator's own generator, which `levels/README.md` marked as provisional; retune them with the real one.
- **Prompts (faithful paraphrase; original in Spanish):**
  - "Review everything and see what we can do next."
- **Result:** `tool/simulate-sort.mjs` (the SORT-8 tray exactly as §9 describes it, and the greedy simulator of task 0003); `tool/test/simulate-sort.test.mjs` (the test vector of §9 and a check that every level's seed is won within its 3★ threshold); new thresholds for the 10 levels, new parameters for levels 5–10 (at most five colors) and new seeds for levels 2, 7, 8 and 10; `docs/level-format.md` describes the tray and quotes the test vector; `levels/README.md` updated; `npm run simulate:sort`.
- **Team modifications:** Reviewed and merged in PR #30 with `tool/simulate-sort.mjs`, tests, and retuned Hexa Sort levels.
- **Errors and corrections:** The thresholds of task 0003 were computed with a tray generator that does not match SORT-8 (one to three single-color runs per stack instead of one color per tile) — detected while reviewing the domain model of #30; with SORT-8, levels 8–10 were won in 0–4% of the greedy games, and the stored seeds of levels 6, 9 and 10 lost. Fixed by retuning with the real generator and by the new test, so the levels cannot drift from the app again.
- **Verification:** the generator gives the three rows of the test vector; `node --test "tool/test/*.test.mjs"` passes (21 tests); `node tool/check-levels.mjs` passes (27 files, 10 fixtures rejected); `node tool/simulate-sort.mjs` gives the stored thresholds for every level.
- **Lessons:** A threshold tuned against a stand-in generator is only as good as the stand-in; the shared test vector now ties the levels to the app's code.
### 2026-12-01 — Client without value objects, tactical DDD in the API and the test rules ([odd/tasks/0008-client-without-value-objects.md](odd/tasks/0008-client-without-value-objects.md), PR #29)

- **Author:** Eduard Velasco
- **Tool / model:** Claude Code (VS Code extension), model Claude Opus 5.5; context7 for the PGlite, Prisma and Pact JS documentation.
- **Task:** Apply the team's decisions of 2026-12-01: new text of C-17, C-19a and C-32 (identical in both repositories), an ADR for tactical DDD without strategic DDD in the API (C-32), and the test rules of `AGENTS.md` §5 (C-23, C-24, C-26).
- **Prompts:** the original prompt is recorded verbatim in the task log. Faithful paraphrase (original in Spanish): "Read the decisions file of 2026-12-01, the API sections of the pull-request review and the test audit, and §3.2, §3.5, §3.6 and §5.2 of the assignment. On branch `feat/client-without-value-objects`, change C-17, C-19a and C-32 with the exact text; write a Proposed ADR for tactical DDD without strategic DDD that explains how it coexists with #23; write the test rules (Test → Testing API → Object Mother, AAA, option B doubles, in-memory database with Prisma and PostgreSQL decided and justified, endpoint tests with the `gameId` filter, Pact, TDD). Do not touch other people's branches; comment in Spanish where they conflict. Open the pull request without merging."
- **Result:** the three requirement rows and a revision-history line; ADR-0009; `AGENTS.md` §4 (aggregates, one repository per aggregate, identity references, value objects where they add a rule) and §5 (rewritten); the stereotypes of `docs/diagrams/README.md`; the domain checklist of the architecture reviewer; the domain-model placement and the test summary in the README; review comments on #27.
- **Team modifications:** the decisions (value objects, DDD scope, option B) are Eduard's, written before the session. The AI chose PGlite for the in-memory database because the prompt delegated that choice; the team confirmed it in the review and merged PR #29 (`0427208`), with tactical DDD aligned in PR #27 (`f598c10`) and ADR-0009 accepted in the pre-delivery cleanup PR.
- **Errors and corrections:** none detected in this change.
- **Verification:** every requirement row was compared with the text of the decision; `node tool/check-architecture.mjs`, `node tool/check-test-names.mjs`, `node tool/check-levels.mjs` and `node --test "tool/test/*.test.mjs"` pass. `npm run check:openapi` fails locally on a file this change does not touch: with no lockfile, npm installs `@redocly/cli` 2.86.0, which reports two errors in `docs/openapi.yaml` that the version CI used for `main` did not report.
- **Lessons:** a rule that names its requirement makes a later change of that requirement easy to trace. The #23 rules survived almost whole because each one had its own reason.

### 2026-12-01 — Bootstrap NestJS, `src/shared/` Clean Architecture and quality gates ([odd/tasks/0001-bootstrap-nestjs.md](odd/tasks/0001-bootstrap-nestjs.md))

- **Author:** Ali Dahouk
- **Pull request:** #31 (`chore/bootstrap-nestjs`)
- **Tool / model:** Antigravity — Gemini 4 Neon (High).
- **Task:** Complete task 0001: scaffold NestJS with strict TypeScript, ESLint, Prettier, lefthook `pre-commit` formatting, `src/shared/` four-layer Clean Architecture, FR-25 response/error envelopes, `GET /api/v1/health`, contract-first Swagger UI at `/api/docs`, `openapi:export`, unit and e2e tests using Testing APIs, and S7 zero-test CI guardrails (C-02, C-05, C-13, C-23, C-24, FR-24, FR-25, NFR-03, ADR-0002, ADR-0003, ADR-0004, ADR-0007).
- **Prompts (faithful paraphrase; original in Spanish):**
  - "Work in `hexablock-api` on branch `chore/bootstrap-nestjs` for task 0001 (`odd/tasks/0001-bootstrap-nestjs.md`). Read only the listed files first, keep `docs/openapi.yaml` from D5 intact while serving it in Swagger `/api/docs`, do not add Prisma/PostgreSQL/auth/business modules yet, present a brief plan with files and dependencies and wait for approval, do not commit or push, and run every quality gate including the S2 proof."
  - "Confirm both alignment points (FR-25 envelope on `/api/v1/health` and non-destructive `openapi:export` to `dist/openapi.yaml`); proceed."
  - "Apply Eduard's PR #31 review comments: remove health domain/use case while keeping `IUseCase` and `DomainError`, return `{ status: 'ok' }` directly from `HealthController`, test `DomainError` in unit tests, remove `400` from `GET /health`, add contract-first `GET /health/ready` (`200` + `503 SERVICE_UNAVAILABLE` per ADR-0007), and re-verify all checks."
- **Result:** NestJS 11 scaffolded in `package.json` (preserving commitlint, lefthook, Ajv, and Redocly) with `package-lock.json`, strict `tsconfig*.json`, `eslint.config.mjs`, `.prettierrc`, `.env.example`, Jest unit/e2e configs (`passWithNoTests: false`), `lefthook.yml` `pre-commit` check, `src/main.ts`, `src/app.module.ts`, four-layer `src/shared/` (`DomainError`, `IUseCase`, `Clock`, `SystemClock`, `ResponseEnvelopeInterceptor`, `GlobalExceptionFilter`, `HealthController`, `SharedModule`, `configureApp`, `loadOpenApiDocument`, `loadAppConfig`), unit (`DomainError`) and e2e (`GET /api/v1/health`, `/api/docs`, `/api/docs-json`, 404 error envelope) tests in `test/` with Testing APIs, `GET /health` and contract-first `GET /health/ready` in `docs/openapi.yaml`, scoped `operation-4xx-response` exceptions for `/health` and `/health/ready` in `.redocly.lint-ignore.yaml`, `tool/export-openapi.mjs`, S7 zero-test enforcement in `tool/check-test-names.mjs` and `tool/check-coverage.mjs` with unit tests in `tool/test/`, and updated `README.md` and `odd/tasks/0001-bootstrap-nestjs.md`.
- **Team modifications:** Ali reviewed the proposed file list, dependencies, and alignment choices before editing (confirming the FR-25 envelope on `GET /api/v1/health`, non-destructive `openapi:export` to `dist/openapi.yaml`, and contract-first `GET /health/ready` in `docs/openapi.yaml`). Following Eduard's review of PR #31, health was removed from `src/shared/domain/` and `src/shared/application/` (`HealthStatus`, `InvalidHealthStatusError`, `CheckHealthUseCase`, `HealthService`) so `HealthController` returns `{ status: 'ok' }` directly, unit tests were refocused on `DomainError`, the synthetic `400` response was removed from `GET /health`, `GET /health/ready` (`200` + `503 SERVICE_UNAVAILABLE` per ADR-0007) was added to `docs/openapi.yaml`, and `operation-4xx-response` was kept active in `redocly.yaml` with scoped exceptions only for `/health` and `/health/ready` in `.redocly.lint-ignore.yaml`. Following Valentina's review of PR #31 on `GlobalExceptionFilter`, `NOT_FOUND` and `CONFLICT` were added to `ErrorCode` in `docs/openapi.yaml`, `SERVICE_UNAVAILABLE` (`503`) and `GAME_HAS_NO_LEVELS` (`400`) were mapped in `DOMAIN_ERROR_STATUS`, `Logger.error` logging was added for unexpected `500 INTERNAL_ERROR` failures, and unit tests were added for all four cases.
- **Errors and corrections:**
  - The initial implementation modeled liveness health as a domain value object (`HealthStatus`) and application use case (`HealthService`), added a synthetic `400` response to `GET /health`, and then briefly disabled `operation-4xx-response` globally in `redocly.yaml` — caught by Eduard's review on PR #31; removed health domain/use-case classes, removed `400` from `GET /health`, added contract-first `GET /health/ready` per ADR-0007, restored `operation-4xx-response` globally, and scoped the exception to `/health` and `/health/ready` in `.redocly.lint-ignore.yaml`.
  - Two newly created TypeScript files had minor formatting diffs — caught by `npm run format:check` and fixed with `npm run format`.
- **Verification:** `npm ci`, `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run build`, `npm test -- --coverage` (2/2 unit tests; 100% line and branch coverage in `src/shared/domain`), `npm run test:e2e` (4/4 e2e tests), `npm run check:openapi` (0 errors, 0 warnings), `npm run openapi:export` (10 paths exported to `dist/openapi.yaml`), `node tool/check-architecture.mjs` (OK + S2 proof: temporary `@nestjs/common` import in `src/shared/domain` failed with `[domain-is-framework-free]`), `node tool/check-test-names.mjs` (6/6 OK), `node tool/check-coverage.mjs` (`src/shared/domain` 100.0%), `node tool/check-levels.mjs` (27 valid, 10 invalid fixtures rejected), `node --test "tool/test/*.test.mjs"` (24/24 passed), and `npx jest --testPathPattern=nonexistent` (exit 1, S7).
- **Lessons:** Infrastructure probes such as `/health` belong solely in the adapter/framework layers rather than polluting `domain/` or `application/`, and linter rules like Redocly's `operation-4xx-response` should be explicitly adjusted instead of adding impossible `400` responses to parameterless endpoints.
### 2026-12-03 — Generic key-value result statistics (P-1) across OpenAPI, domain model and ER diagram ([odd/tasks/0009-openapi-key-value-stats.md](odd/tasks/0009-openapi-key-value-stats.md))

- **Author:** Ali Dahouk
- **Tool / model:** Antigravity (Google), model Gemini 4 Neon.
- **Task:** Apply decision P-1 (generic key → integer `stats` maps aligned with `hexablock-app`) across `docs/openapi.yaml`, `docs/domain-model.md`, and `docs/diagrams/er-diagram.puml`, and record the change in `odd/tasks/0009-openapi-key-value-stats.md` (C-22, C-32, C-33, FR-12, FR-13, FR-21, FR-22, FR-25, NFR-01, NFR-02).
- **Prompts (faithful paraphrase; original in Spanish):**
  - "Work in `hexablock-api` on branch `docs/openapi-key-value-stats` to apply decision P-1 (generic key → value `stats` aligned with `hexablock-app`) across `docs/openapi.yaml`, `docs/domain-model.md`, and `docs/diagrams/er-diagram.puml`, create `odd/tasks/0009-openapi-key-value-stats.md`, append a row to `AI_USAGE.md` without reformatting earlier rows, run `npm run check:openapi` and the `tool/check-*.mjs` scripts, and leave changes uncommitted with an exact Conventional Commits command."
- **Result:** Replaced fixed stat fields in `docs/openapi.yaml` with `StatsMap` (`stats`) + `achievedAt` across `LevelProgressItem`, `EndlessGameProgress`, `LevelBasedGameProgress`, `SyncProgressRequest`, `EndlessLeaderboardEntry`, `LevelBasedGlobalLeaderboardEntry` (keeping structural `levelsCompleted` so `GlobalLeaderboardEntry`'s `oneOf` stays unambiguous), and `LevelLeaderboardEntry`, with updated examples for all four variants (`hexa-lines`, `hexa-merge`, `hexa-fit`, `hexa-sort`) and `PlayerProgress.mergeWith` + `stats_config` ranking descriptions; updated `docs/domain-model.md` (`VariantStatsConfig`, `ResultStats`, `GameResult`, `LevelResult`, `games.stats_config`, JSONB `stats` + `achieved_at` + `updated_at` in `game_progress`/`level_progress`, JSONB leaderboard SQL and expression indexes); synchronized `docs/diagrams/er-diagram.puml`; created `odd/tasks/0009-openapi-key-value-stats.md`.
- **Team modifications:** Pending review in the pull request on `docs/openapi-key-value-stats` (including re-exporting `docs/diagrams/er-diagram.png`).
- **Errors and corrections:** None detected during verification. Preserved `levelId` on `LevelProgressItem` (matching `level_progress` PK and `hexablock-app`) rather than introducing a non-existent `levelNumber` field.
- **Verification:** `npm run check:openapi` (valid, 0 errors, 0 warnings), `node tool/check-architecture.mjs`, `node tool/check-test-names.mjs`, and `node tool/check-levels.mjs`.
- **Lessons:** Keeping `levelsCompleted` as a structural field on `LevelBasedGlobalLeaderboardEntry` keeps `GlobalLeaderboardEntry`'s OpenAPI 3.1 `oneOf` unambiguous while moving all variant-specific metrics into `stats` and parameterizing `RANK-1`..`RANK-3` through `games.stats_config`.
### 2026-12-02 — Pre-delivery documentation cleanup across ADRs, UML rules, README and AI usage log (docs; no task document)

- **Author:** Ali Dahouk
- **Pull request:** `docs/delivery-cleanup`
- **Tool / model:** Antigravity agent — Gemini 4 Hydrogen.
- **Task:** Apply the six pre-delivery documentation fixes requested by Eduard Velasco before functional implementation: remove private-repo references and clarify route/version protection in ADR-0006, replace internal course/professor wording in `docs/` with public technical phrasing, resolve all pending `Team modifications` and `Critical evaluation` TODOs in `AI_USAGE.md`, align `docs/diagrams/README.md` with the team's updated UML rules, accept ADR-0009, and ensure `README.md` does not promise missing diagrams.
- **Prompts (faithful paraphrase; original in Spanish):**
  - "Work in `hexablock-api` on branch `docs/delivery-cleanup`: apply the 6 delivery cleanup fixes requested by Eduard (ADR-0006 public rationale without private links, remove internal professor/course wording in `docs/`, resolve pending/TODO entries and Critical evaluation in `AI_USAGE.md` without reformatting tables, update `docs/diagrams/README.md` UML rules, accept ADR-0009, and align `README.md` with existing diagrams). Present a short plan first, wait for approval, do not commit or touch `main`, and run all `tool/` checks and `npm run check:openapi`."
- **Result:** Updated `docs/adr/0006-admin-only-level-changes.md`, `docs/adr/0009-tactical-ddd-in-the-api-domain.md`, `docs/adr/0003-clean-architecture-in-nestjs.md`, `docs/adr/0007-deployment-provider.md`, `docs/level-format.md`, `docs/diagrams/README.md`, `README.md`, and `AI_USAGE.md`.
- **Team modifications:** Ali reviewed and approved the 6-point plan before any file was edited.
- **Errors and corrections:** None detected in this change.
- **Verification:** `node tool/check-architecture.mjs`, `node tool/check-test-names.mjs`, `node tool/check-levels.mjs`, `node --test "tool/test/*.test.mjs"`, and `npm run check:openapi` all pass on `docs/delivery-cleanup`.
- **Lessons:** Running a repository-wide grep for internal references and pending markers before delivery catches stale private-repo links and unfinished log entries in one pass.

### 2026-12-03 — Prisma schema, PostgreSQL migration, idempotent seed, `/health/ready` and PGlite harness ([odd/tasks/0010-database-prisma.md](odd/tasks/0010-database-prisma.md))

- **Author:** Ali Dahouk
- **Pull request:** `feat/database-prisma`
- **Tool / model:** Antigravity — Gemini 4 Neon (High).
- **Task:** Implement data infrastructure PR #1: Prisma 6 schema and initial PostgreSQL migration matching `docs/domain-model.md` §4 (`games`, `users`, `levels`, `game_progress`, `level_progress`, `CHECK` constraints, `ON DELETE/UPDATE RESTRICT`, `lower(username)` unique index, JSONB ranking expression indexes), `PrismaService` + `DatabaseHealthCheck` port + real `GET /api/v1/health/ready` (`200` `{ status: 'ready', database: 'up' }` / `503 SERVICE_UNAVAILABLE`), idempotent `prisma/seed.ts` (4 variants with P-1 `stats_config`, 25 version-guarded levels from `levels/`, env-driven Argon2id `ADMIN`), reusable in-memory PGlite test harness (`@electric-sql/pglite` + `@electric-sql/pglite-socket`), unit/e2e/integration tests, `.env.example`, `README.md`, and `odd/tasks/0010-database-prisma.md` (C-05, C-22, C-23, C-24, C-31, FR-23, FR-25, NFR-01, NFR-02, NFR-03, NFR-06).
- **Prompts (faithful paraphrase; original in Spanish):**
  - "Work in `hexablock-api` on branch `feat/database-prisma` to implement PR #1 of data infrastructure: Prisma schema and PostgreSQL SQL migration matching `docs/domain-model.md` §4 (5 tables, `CHECK` constraints, `ON DELETE/UPDATE RESTRICT`, `lower(username)` unique index, JSONB expression indexes), `PrismaService` and Clean Architecture readiness probe for `GET /health/ready` matching `docs/openapi.yaml`, idempotent `prisma/seed.ts` (4 games with P-1 `stats_config`, `levels/`, env-driven Argon2id `ADMIN` with zero hardcoded secrets), reusable PGlite test harness and unit/e2e/integration tests, `.env.example`, `package.json`, `README.md`, `odd/tasks/0010-database-prisma.md`, and `AI_USAGE.md` without reformatting previous rows; run all verification checks and leave changes uncommitted."
- **Result:** Added `prisma/schema.prisma`, `prisma/migrations/20261203000000_init/migration.sql`, `prisma/migrations/migration_lock.toml`, and `prisma/seed.ts`; added `ServiceUnavailableError`, `DatabaseHealthCheck` port, `PrismaService`, `PrismaDatabaseHealthCheck`, `GET /api/v1/health/ready` in `HealthController`, and `SharedModule` wiring; added `PGliteTestDatabase` (`test/support/pglite-database.ts`) running `prisma migrate deploy` over `PGLiteSocketServer` with unit (`service-unavailable.error.spec.ts`, `health.controller.spec.ts`), e2e (`health.e2e-spec.ts`), and PGlite integration (`database-prisma.e2e-spec.ts`) tests; updated `package.json`, `tsconfig*.json`, `lefthook.yml`, `.env.example`, `README.md`, and created `odd/tasks/0010-database-prisma.md`.
- **Team modifications:** Following Eduard's review on PR #34, moved `ServiceUnavailableError` from `src/shared/domain/` into `src/shared/application/ports/database-health-check.ts` as an application port error for `DatabaseHealthCheck`.
- **Errors and corrections:**
  - Running PGlite inside Jest's default Node VM context failed with `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING_FLAG` because `@electric-sql/pglite-utils` loads WASM assets via dynamic `import()` — caught on the first `npm run test:e2e` run and fixed cross-platform by invoking Jest via `node --experimental-vm-modules ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand`.
  - The initial `PGliteTestDatabase.resetTables()` passed five semicolon-separated `DELETE` statements to Prisma `$executeRawUnsafe`, which PostgreSQL rejected as a multi-command prepared statement (`42601`) — caught immediately by `database-prisma.e2e-spec.ts` and replaced with a single `TRUNCATE TABLE ... CASCADE` statement.
  - Prettier flagged formatting in two newly created test support files — caught by `npm run format:check` and resolved with `npm run format`.
- **Verification:** `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run build`, `npm test -- --coverage` (4 suites, 11 unit tests; `src/shared/domain` 100.0%), `npm run test:e2e` (2 suites, 11 e2e/integration tests on PGlite), `npm run check:openapi`, `node tool/check-architecture.mjs`, `node tool/check-test-names.mjs` (22 tests checked), `node tool/check-coverage.mjs`, and `node tool/check-levels.mjs`.
- **Lessons:** Verifying `docs/openapi.yaml` directly before coding prevented a contract mismatch on `GET /health/ready` (`status: "ready"` rather than `"ok"`), and launching `prisma migrate deploy` asynchronously via `execFile` avoids deadlocking `PGLiteSocketServer` on the same Node.js event loop.

### 2026-12-03 — Pure TypeScript AOP decorators over IUseCase ([odd/tasks/0011-aop-decorators.md](odd/tasks/0011-aop-decorators.md))

- **Author:** Ali Dahouk
- **Pull request:** `feat/aop-decorators`
- **Tool / model:** Antigravity — Gemini 4 Neon (High).
- **Task:** Implement the three framework-free AOP decorators over `IUseCase<TInput, TOutput>` (role authorization, exception translation with retry, and sensitive-data-safe logging), the `decorateUseCase(...)` composition helper, the `UseCaseLogger` port and `NestUseCaseLogger` adapter wired in `SharedModule`, unit tests with Testing APIs, `odd/tasks/0011-aop-decorators.md`, and README AOP documentation (C-05, C-06, C-08, C-13, C-22, C-23, NFR-02, NFR-03, NFR-06, ADR-0003, ADR-0006).
- **Prompts (faithful paraphrase; original in Spanish):**
  - "Work in `hexablock-api` on branch `feat/aop-decorators` to implement PR #2: the three pure TypeScript AOP decorators over `IUseCase<TInput, TOutput>` (authorization by role, exception translation with retry, and logging with recursive sensitive-data redaction) plus a composition helper in `src/shared/application/decorators/`, a NestJS `UseCaseLogger` adapter in `src/shared/interface-adapters/logging/` wired into `SharedModule`, unit tests with Testing APIs (`should_<result>_when_<condition>`, AAA, >= 90% coverage), `odd/tasks/0011-aop-decorators.md`, and an appended `AI_USAGE.md` entry without reformatting prior rows. Run all verification commands and leave changes uncommitted with an exact Conventional Commits command."
- **Result:** Added `UseCaseLogger` port (`src/shared/application/ports/use-case-logger.ts`), pure TypeScript decorators (`AuthorizingUseCaseDecorator`, `ResilientUseCaseDecorator`, `LoggingUseCaseDecorator`), recursive sensitive-data redaction (`redactSensitiveData`), aspect `DomainError` subclasses (`UnauthorizedError`, `ForbiddenError`, `UnexpectedError`), and `decorateUseCase(...)` in `src/shared/application/decorators/`; implemented `NestUseCaseLogger` in `src/shared/interface-adapters/logging/nest-use-case-logger.ts` and exported it via `USE_CASE_LOGGER` in `SharedModule`; mapped `INTERNAL_ERROR` to HTTP 500 in `GlobalExceptionFilter`; added hand-written fakes (`RecordingUseCaseLogger`, `SteppingClock`), five Testing APIs in `test/support/`, and 34 new unit tests in `test/unit/shared/`; documented the decorators in `README.md` and `odd/tasks/0011-aop-decorators.md`.
- **Team modifications:** Pending review in the pull request on `feat/aop-decorators`.
- **Errors and corrections:**
  - The first draft of `test/support/nest-use-case-logger.test-api.ts` indexed `jest.SpyInstance['mock']['calls']`, which ESLint `@typescript-eslint/no-unsafe-member-access` rejected — caught on the first `npm run lint -- --max-warnings=0` run and fixed by capturing logged strings directly in typed `mockImplementation` callbacks.
- **Verification:** `npm run lint -- --max-warnings=0`, `npm run format:check`, `npm run build`, `npm test -- --coverage` (40/40 unit tests; 100.0% line coverage in `src/shared/domain` and `src/shared/application`), `npm run test:e2e` (4/4 e2e tests), `npm run check:openapi` (0 errors, 0 warnings), `node tool/check-architecture.mjs` (4 of 5 rules applied, OK), `node tool/check-test-names.mjs` (44 tests OK), and `node tool/check-coverage.mjs` (100.0% in both required areas).
- **Lessons:** Mapping `INTERNAL_ERROR` explicitly in `GlobalExceptionFilter` ensures that `UnexpectedError` (thrown as the safe fallback by `ResilientUseCaseDecorator`) produces HTTP `500` instead of falling back to `400`, keeping the entire AOP-to-HTTP pipeline aligned with `docs/openapi.yaml`.

## Critical evaluation

- **Approximate share of code with AI assistance:** Currently in pre-scaffold design and tooling phase (`src/` has not been created yet). Most deliverables so far — requirement catalog, ADRs, OpenAPI 3.1 contract, `docs/domain-model.md`, 25 level JSON files, and `tool/` validation/simulation scripts — were drafted with AI assistance and reviewed, corrected, and approved by the team; the final production-code share will be measured once `src/` implementation lands.
- **Cases where the AI was wrong or suboptimal, and how we detected them:** the _Errors and corrections_ field of each entry has the details. The table below collects them and is updated at every milestone, not only at the end.

| Date       | What the AI got wrong                                                                                            | How it was detected                                                           | Category     |
| ---------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------ |
| 2026-10-28 | First commits authored as the AI, with the attribution line glued to the subject                                 | Eduard reviewed the commit metadata                                           | Process      |
| 2026-10-28 | Proposed architecture written as binding rules                                                                   | Eduard's review                                                               | Design       |
| 2026-10-28 | Repository folders placed inside the course folder, then nested                                                  | Eduard's review                                                               | Process      |
| 2026-10-28 | Nine requirements misclassified as non-functional; rows bundling several requirements                            | Eduard questioned the classification                                          | Requirements |
| 2026-10-28 | Commit bodies over 100 characters                                                                                | The `commits` check in CI                                                     | Tooling      |
| 2026-10-28 | Dependabot commits rejected by commitlint                                                                        | CI                                                                            | Tooling      |
| 2026-11-08 | Could not run speech recognition on the meeting audio; corrected the existing transcription from context instead | The AI reported the limitation itself and listed the passages to check by ear | Tooling      |
| 2026-11-28 | Used unsupported `--fail-on-warning` flag for `@redocly/cli` v2 and left an unquoted colon in a YAML description | Caught immediately when running `npm run check:openapi` locally               | Tooling      |
| 2026-12-01 | Hexa Sort thresholds tuned with a stand-in tray generator that SORT-8 later contradicted | Reviewing the app's domain model (#30) and its test vector | Design |
| 2026-12-01 | Initial `GET /health` entry in `docs/openapi.yaml` omitted a `4XX` response required by Redocly `recommended-strict` | Caught locally by `npm run check:openapi` | Contract |
| 2026-12-02 | Modeled liveness health as a domain value object and use case, and added a synthetic `400` response to `GET /health` | Eduard's review on PR #31 | Design |
| 2026-12-03 | Invoked Jest without `--experimental-vm-modules` for PGlite and sent multi-statement `DELETE` via `$executeRawUnsafe` | Caught immediately on the first `npm run test:e2e` run | Tooling |

- **Impact on productivity and quality:** AI tools significantly accelerated boilerplate-heavy and verification-oriented tasks — authoring the OpenAPI 3.1 contract and Redocly CI gate, generating and solving 25 progressive puzzle levels, building deterministic `tool/` checks (`check-levels.mjs`, `simulate-sort.mjs`, `check-architecture.mjs`), and drafting `docs/domain-model.md` and ADRs. Quality held up only where human review and automated checks actively challenged the output: team reviews caught requirement misclassifications, an anemic `ProgressMerger` split, a `SELECT ... FOR UPDATE` concurrency gap on first sync, and a stand-in SORT-8 generator that diverged from the app's domain model, turning each finding into a permanent CI check or ADR rule.

## Effective prompts

Prompts that produced the best results, kept as reusable examples.

- "Are you sure about X? Check it against <standard or source> and tell me what is wrong before changing anything." — made the AI find and fix defects in its own catalog.
- "Ask me everything that is not explicit; assume nothing." — turned silent assumptions into explicit decisions.
