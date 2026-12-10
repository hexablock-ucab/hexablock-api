# ADR-0010: Two entries per module, one for the ports and one for the Nest wiring

- **Status:** Accepted
- **Date:** 2026-12-09
- **Proposed by:** Valentina Maza
- **Deciders:** Eduard Velasco, Ali Dahouk, Valentina Maza
- **Requirements:** C-05, C-08, C-29, NFR-02, NFR-03
- **Amends:** ADR-0003, the paragraph "One public entry per module" and the `index.ts` line of its tree. The rest of ADR-0003 stands.

## Context

ADR-0003 gives each module one public entry, `src/modules/<module>/index.ts`. That entry exported the module's Nest module and its injection tokens next to the input ports, so a layer-3 file of another module could import layer 4 of this module through the entry, and the architecture check did not see it: the rule `adapters-do-not-import-frameworks` looked at the path of the import, not at what the entry re-exported. On the code before task 0019 the check found 5 such imports once it followed entries.

The Nest modules still have to import each other (`ProgressModule` imports `AccountsModule` to reach `FIND_USERNAMES_USE_CASE`), and `app.module.ts` imports all three. Those importers are layer 4, so they may depend on layer 4.

## Decision

Each module has two entries:

| Entry | Exports | Who may import it |
|---|---|---|
| `src/modules/<module>/index.ts` | The input ports (`I<Name>UseCase`), their input and output types, and the guards. Never layer 4. | Any other module, in any layer the Dependency Rule allows. |
| `src/modules/<module>/frameworks/index.ts` | The Nest module and its injection tokens. | Only `src/app.module.ts` and the `*.module.ts` files of other modules. |

A module still never imports a file inside another module other than one of these two entries. The architecture check enforces it: `adapters-do-not-import-frameworks` resolves every import through the entries it passes (`forbiddenTargets`), and `frameworksEntryImporters` (`\.module\.ts$`) names the only files allowed to import a frameworks entry.

## Alternatives considered

| Option | Why not |
|---|---|
| Keep one entry and let it export the Nest module | Layer 3 of another module can reach layer 4 through it, which is the violation the check found. |
| One entry, and the Nest modules import each other's files directly | Breaks the module boundary of ADR-0003 for every Nest module. |
| One entry, and `app.module.ts` wires every cross-module provider | Moves each module's wiring out of its own `frameworks/` folder, against ADR-0003 ("each module's `frameworks/` folder wires its plain use-case classes"). |

## Consequences

- What another module may use is the input port, typed and free of Nest. What the composition root needs is in a separate file that only layer 4 reads.
- `AGENTS.md` §3, the `README.md` and the layers diagram name both entries.
- A new module adds both entries; the rules use `*` for the module name, so no rule changes.

## References

- Martin, R. C. (2017). *Clean Architecture*, ch. 22 (the Dependency Rule) and ch. 34 (package by component).
- ADR-0001 (an Accepted ADR is never edited to change its decision) and ADR-0003.
