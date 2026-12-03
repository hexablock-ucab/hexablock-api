# ADR-0009: Tactical DDD in the API domain, without strategic DDD

- **Status:** Accepted
- **Date:** 2026-12-01
- **Proposed by:** Eduard Velasco
- **Deciders:** Eduard Velasco, Ali Dahouk, Valentina Maza
- **Requirements:** C-05, C-29, C-32, FR-12, FR-20 to FR-23, NFR-02, NFR-03

## Context

The API keeps four things: user accounts, each player's progress per `gameId`, the leaderboards and the level definitions (assignment §5.2, FR-20 to FR-23). Some of their rules must hold every time the data changes:

- Synchronized progress is merged, never replaced, and a stored best result never gets worse (FR-12, FR-21).
- The progress of one variant carries the results that variant allows: a record for an endless variant, results per level for a level-based one (FR-21, C-22).
- A level keeps its identity, and a new version of it must be greater than the stored one (FR-23, ADR-0006).
- The server, not the request, assigns the role of an account (FR-20, NFR-06d).

Each of these rules covers an object together with the values it contains (a progress and its level results, a level and its document), and each must hold before the change is saved. That is the job of an aggregate: a cluster of objects with one root that checks the rules and is saved as one unit (Esposito, *Clean Architecture with .NET*, 2024, ch. 6).

The rules merged in #23 (`AGENTS.md` §4, *Domain model*) already give the API a rich model: behavior lives with its data, there are no setters, value objects validate themselves, and persistence stays outside the model. They left aggregates out because no invariant seemed to span several objects. The rules above show that one does: the progress of a variant and its level results. C-32 now asks the API to model its domain with tactical DDD and to record the choice in an ADR.

DDD has two parts (Esposito, 2024, ch. 2). Strategic design splits a large business domain into bounded contexts with their own languages and maps how those contexts relate. Tactical design gives the building blocks of the model inside one context: entities, value objects, aggregates and repositories.

## Decision

The API domain uses **tactical DDD** and **no strategic DDD**.

**Tactical building blocks:**

- **Aggregates protect their rules.** Each aggregate has one root, an entity that is the only way into the aggregate. Every operation that changes the aggregate goes through the root, which checks the rules before it changes anything. The aggregates come from the rules in *Context*:
  - `UserAccount` in `accounts`;
  - `PlayerProgress` in `progress`, one per user and `gameId`, which holds that player's level results and record;
  - `LevelDefinition` in `levels`.

  `docs/domain-model.md` (deliverable D4) lists every class of each aggregate.
- **Entities** compare by their identity. An entity that belongs to an aggregate is reached only through its root.
- **One repository per aggregate.** The repository port lives in the `application/ports/` folder of the module that uses it (ADR-0003). It loads and saves a whole aggregate in one transaction. There is no repository for a value object or for an entity inside an aggregate.
- **References between aggregates use identity.** An aggregate holds the identity of another one (`UserId`, `LevelId`, `GameId`), never the object. This matches the module boundary of ADR-0003: a module never imports the domain of another module.
- **One aggregate changes per use case.** A use case may read other aggregates through their ports, but it saves only one aggregate. A rule that needs two aggregates to change together is a reason to review the boundaries in `docs/domain-model.md`, not to save both.
- **Value objects where they add a rule** (C-32). A concept becomes a value object when it has a rule of its own: a format, a range, an order or an operation. A primitive stays only where no rule applies to it, and `docs/domain-model.md` lists each one with its reason.
- **The leaderboard is a query, not an aggregate.** Rankings are computed from the stored progress and never stored (team decision 22). A query port in layer 2 returns application read models. It has no repository and changes nothing.
- **Domain services and domain events are not used today.** A domain service would hold a rule that belongs to no aggregate, and every rule above belongs to one. No part of the API reacts to something that happened in another part, so domain events would have no subscriber. Adding either one later needs a rule that requires it, recorded in `docs/domain-model.md`.

**No strategic DDD:** no bounded contexts, context maps, anti-corruption layers or shared kernels. The domain has four concepts, one team of three people and one deployable service (C-29), and one glossary is enough for all of it. The modules of ADR-0003 (`accounts`, `progress`, `levels`) package the code by component and give the architecture check a boundary. They are not bounded contexts: they share one language and one glossary, and `src/shared/` holds common code, not a shared kernel.

**Relationship with the rules merged in #23.** Every rule of `AGENTS.md` §4 (*Domain model*) stays: one name per concept, behavior with its data (*tell, don't ask*), no setters, read-only getters only where something outside needs a value, immutable value objects, identity comparison, and reconstruction through `restore(...)` with Prisma models outside the domain. This ADR changes three things in those rules:

- it adds aggregate roots and the repository rule;
- it replaces the sentence that excluded aggregates;
- it renames the role "class with identity" to **entity**, the term the class diagram already uses.

## Alternatives considered

| Option | Why not |
|---|---|
| Keep the rules of #23 without aggregates | The progress of a variant and its level results must change together under one rule (FR-12, FR-21). Without an aggregate root, nothing stops a use case or a second repository from saving a level result outside that rule. C-32 now asks for tactical DDD. |
| Full DDD (tactical and strategic) | Bounded contexts and context maps solve a large domain with several teams and languages. This domain has four concepts, one team and one service (C-29), so they would add documents and translation layers without meeting any requirement. |
| An anemic model with the rules in the use cases | It breaks the Dependency Rule's purpose of keeping business rules in the inner layers. It also spreads one rule over several use cases. Martin (*Clean Architecture*, 2017, ch. 20) places critical business rules in entities. |
| Value objects for every primitive | A value object with no rule adds a class and a mapper and protects nothing. C-32 asks for value objects where they add a rule. |

## Consequences

- `docs/domain-model.md` marks each class as an aggregate root, an entity or a value object, and names the aggregate it belongs to. The repository ports follow the aggregates, one each.
- The class diagram shows the aggregate roots with `«Aggregate Root»`. It draws each aggregate's parts as composition from the root and references between aggregates as attributes holding an identity (`docs/diagrams/README.md`).
- Tests exercise an aggregate's rules through its root and the use cases. The repository fakes in unit tests store and return whole aggregates (`AGENTS.md` §5).
- A rule that needs a domain service or a domain event changes this ADR first.
- `docs/domain-model.md` (open in #27) must replace the sentence "no aggregates, no domain services and no domain events" and the role "class with identity" before it merges.

## References

- Esposito, *Clean Architecture with .NET* (2024), ch. 2 (strategic and tactical design) and ch. 6 (entities, value objects, aggregates and roots).
- Martin, *Clean Architecture* (2017), ch. 20 (business rules and entities).
