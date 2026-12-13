@AGENTS.md

# Claude Code rules for this repository

The rules in `AGENTS.md` apply first. This file adds how Claude Code works here.

## The task size picks the level

| Task                                                                                                 | Level          | What you do                                                                              |
| ---------------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------- |
| A question, an explanation, a review                                                                 | **Chat**       | Answer. Do not edit files.                                                               |
| A small, understood change (one or two files, clear outcome)                                         | **Agent**      | Do it directly, test first, verify, done. No task document.                              |
| A substantial change (two or more meaningful steps, a design decision, or work worth resuming later) | **Agent team** | Open an ODD task document, then orchestrate `odd-explore` → `odd-worker` → `odd-verify`. |

When in doubt between two levels, ask the user with one closed question.

## ODD: Organic Driven Development

ODD is the workflow of this repository. It applies spec-driven principles (Martinelli, 2026) only where they pay off: one document per substantial task, nothing for small tasks.

For a substantial task:

1. **Explore.** Delegate read-only mapping to `odd-explore`. Read the requirement IDs the task touches in `docs/requirements.md`, the relevant ADRs and, when available, the assignment section they trace to (see _The assignment and the course readings_ in `AGENTS.md` §2).
2. **Resolve uncertainty.** If a real decision is open, ask the user. Use the `grill-me` skill for design questions and `weigh-options` when two options compete. Never decide architecture silently.
3. **Track.** Create `odd/tasks/NNNN-<slug>.md` from `odd/_TEMPLATE.md` with the `odd-task` skill. Each spec `S#` links to requirement IDs. Copy the user's request verbatim into `## Log`.
4. **Implement.** Delegate bounded work to `odd-worker`. Always pass `## Allowed edit surfaces` (exact paths) and `## Verification` (exact commands).
5. **Verify.** Delegate to `odd-verify` for a verdict per `S#`. Delegate to `architecture-reviewer` when the change touches a layer boundary, a port, an endpoint contract or an aspect.
6. **Close.** Update the README sections, `docs/openapi.yaml` and diagrams if needed. Run `ci-local` and `log-ai-usage`. Ship with the `ship` skill.

Keep the task document current. Append every user decision and every verdict to `## Log` as it happens. The document is what survives a context reset.

## Course sources

See `AGENTS.md` §2 (_The assignment and the course readings_). Where your copy of the assignment and the readings lives is a personal setting: put it in your own `CLAUDE.local.md`, which Git ignores.

## Delegation routing

- Read-only exploration: `subagent_type: odd-explore` (never `general-purpose` for this).
- Bounded implementation: `subagent_type: odd-worker`.
- Tests, builds and spec probes: `subagent_type: odd-verify`.
- Independent design review: `subagent_type: architecture-reviewer`.
- Do not pass `model` on these calls. The agent files pin model and effort.
- Independent work runs in parallel. Two writers never share an edit surface.

## Context hygiene

- One task per session. When a task closes, start a new session (`/clear`) for the next one.
- Compact (`/compact`) or restart when the context passes about 150k tokens, after you write the state to the task document. The `context-check` hook reminds you and the user when that happens; act on it at the next task boundary, never in the middle of a step.
- Read whole files once instead of many small ranges. Batch independent tool calls.

## Skills of this repository

| Skill              | Use it to                                                                                          |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| `odd-task`         | Create or update an ODD task document.                                                             |
| `document-pattern` | Add a design pattern, SOLID example or aspect to the README with justification and a code excerpt. |
| `log-ai-usage`     | Write the `AI_USAGE.md` entry for the current task, with the real prompts.                         |
| `ship`             | Create the branch, make Conventional Commits and open the PR.                                      |
| `git-rescue`       | Recover from a git mistake safely.                                                                 |
| `ci-local`         | Run every CI check locally before a push.                                                          |
| `weigh-options`    | Compare design options against the code and requirements, and recommend one.                       |

The `Mentor` output style (`.claude/output-styles/mentor.md`) is optional: turn it on with `/output-style mentor` when you want each design decision explained for the defense.

Global skills that also help here: `grill-me` (interview the user about a design), `handoff` (pass the session to a teammate), `writing-for-agents` (edit this file or a skill), `context7` (current library docs).

**Do not use the superpowers planning skills** (`brainstorming`, `writing-plans`, `executing-plans`) in this repository. The superpowers plugin is disabled here because ODD owns planning. Two planning systems produce conflicting documents.

## Things you never do

- Add a module, table or use case for one specific `gameId`. Use the generic model and the per-`gameId` level-schema validators instead.
- Commit, push or merge without the user asking. Commits happen through the `ship` skill.
- Answer "it works" without observed test output.
- Invent an API, a package version or a NestJS feature. Check with `context7`.
