# Diagrams

Mandatory diagrams (assignment §4, requirement C-11). Each one is kept as an **editable source** in this folder and exported as a high-resolution PNG that the README embeds.

| Diagram | Must show | Source | Export | Status |
|---|---|---|---|---|
| Class diagram | The main classes (entities, use cases, repositories, services, presenters); generic types in UML template notation and how each variant instantiates them; inheritance, implementation, association, aggregation and composition; the Clean layer of each class (color or stereotype); the design patterns. No low-level UI widgets. | [`class-model.json`](class-model.json) → [`class-diagram.drawio`](class-diagram.drawio) | [`class-diagram.png`](class-diagram.png), [`class-diagram.svg`](class-diagram.svg), [explorer](class-explorer.html) | Available, generated |
| Clean Architecture layers | The four concentric layers with their main components, dependency arrows pointing to the center, a color legend, and the ports and adapters between layers. | [`class-model.json`](class-model.json) → [`clean-architecture.drawio`](clean-architecture.drawio) | [`clean-architecture.png`](clean-architecture.png), [`clean-architecture.svg`](clean-architecture.svg) | Available, generated |
| Entity-relationship (supporting, not required by C-11) | The PostgreSQL tables with columns, types, primary, foreign and unique keys, the module that owns each table and the cardinality of each relationship, as fixed in `docs/domain-model.md` §4 (D4). | [`er-diagram.puml`](er-diagram.puml) | [`er-diagram.png`](er-diagram.png) | Available |

The class diagram and the layers diagram are required in both repositories (C-11).

## Legend (the course convention)

Every class in the class diagram shows its layer with a color and a shape, following the convention used in the course:

| Layer | Color | Mark | Contents |
|---|---|---|---|
| Domain (entities) | Yellow | Triangle | Aggregate roots, entities, value objects, level-schema validators |
| Application (use cases) | Purple | Square | Services that implement the use cases |
| Ports | Green | — | Interfaces: input (driving) ports on the left, output (driven) ports on the right |
| Infrastructure (interface adapters, frameworks and drivers) | Blue | Circle | View models, controllers, repository implementations, adapters to external services |

The Clean layers diagram keeps the four rings the assignment requires (§3.4); the class diagram uses this legend, so blue covers both outer rings.

## Stereotypes and UML style

- **Domain classes** carry one of three stereotypes, taken from `docs/domain-model.md` (tactical DDD, ADR-0009): `«Aggregate Root»`, `«Entity»` (a class with identity inside an aggregate) or `«Value Object»`. There are no domain service, domain event or factory stereotypes, because the model has none (a factory method is named as a pattern in its note).
- **Aggregates:** the root owns the parts of its aggregate by composition (filled diamond on the whole/root side only). A reference to another aggregate is a private attribute holding its identity (`- userId: UserId`), with no association line to the other root.
- **Repositories:** one per aggregate. The port is an `«interface»` named after its aggregate (`ProgressRepository`); the adapter carries `«Adapter»` and realizes the port.
- **Other classes** keep their architectural role: `«interface»` for ports, and `«Use Case»`, `«Adapter»`, `«DTO»`, `«Mapper»` or `«Presenter»` where the name does not make it obvious.
- **GoF patterns** are named in a note attached to the participating classes (pattern and role, for example "Strategy: concrete strategy"), so they do not mix with the stereotypes.
- **Notation:** standard UML 2.5 class diagram notation.
- **Members:** attributes are private (`-`, for example `- value: Integer`), without `{readOnly}` modifiers, and without nullable `?` or `[0..1]` multiplicity suffixes. Operations show their visibility, parameters, and explicit return type, including `: void` for operations that return nothing. There are no setters. Operations cover business behaviors, rule queries, and named static reconstruction methods (`restore(...)`). Constructors are drawn with their parameters and without the `«create»` stereotype. Static members are underlined and abstract ones in italics.
- **Generics:** a generic class shows the names of its type parameters in the dashed box that crosses its top-right corner (the bounds are in `docs/domain-model.md`), and each instantiation is a line labelled `«bind» <TInput = RegisterInput, TOutput = AuthOutput>`, with `=`.
- **Errors:** no line goes to an error class; an operation that raises one shows it as `{exception ValidationError}` after its return type (Larman 7.6). The error classes are drawn once, with their generalization.
- **Relations:** generalization (solid line, hollow triangle), realization of an interface (dashed line, hollow triangle), association (solid line, with navigability, multiplicities and role names), aggregation (hollow diamond on the whole side only), and composition (filled diamond on the whole side only). Do not draw `«use»` dependency arrows.
- **Completeness:** every class and interface of `src/` appears in one class diagram, the Nest modules excepted (they are the composition root, drawn in the layers diagram). The README embeds that single diagram; the explorer filters it by module, layer or pattern.

## How the diagrams are made

- **One source:** [`class-model.json`](class-model.json) lists every class, interface and enumeration of `src/` (`classes`), every data-only interface and type alias (`records`, used as types in the signatures and not drawn as boxes), the classes left out with their reason (`exclusions`: the Nest modules, drawn in the layers diagram as the composition root) and the rules the code breaks today (`knownContradictions`).
- **One engine:** `node tool/class-model/generate.mjs` lays out the class diagram with ELK Layered and orthogonal routing (one band per layer, one container per module) and draws the class diagram, the layers diagram and the explorer from the same model. It writes the SVG, a high-resolution PNG and an editable draw.io file of each diagram. The renderer is the one of hexablock-app PR #31.
- **Checked by programs, not by eye** (CI and the `pre-push` hook):
  - `generate.mjs --check` fails when a generated file is out of date, when a line crosses a class box, when two boxes of the layers diagram overlap, or when the model breaks a UML rule of the notation below (a public attribute, `{readOnly}`, `?` or `[0..1]`, an interface with attributes, a dependency arrow, an empty class, data without a data stereotype, an operation without return type, an unused type parameter, an abstract class without subclass, a class without relations, a line to an error, an outward relation).
  - `check-code.mjs` reads `src/` with the TypeScript compiler API and compares it with the model in both directions: classes and their module, layer and folder, type parameters and bounds, generalizations and realizations, attributes with type and visibility, constructors, public operations with parameters and return type, and the field, heritage clause or use that backs each relation. Every difference names its file and line.
- A known contradiction is drawn as the code is, reported as a warning and listed in the pull request: the diagram never hides what the code does.
- Export: the PNG of the class diagram at 1.5x and the layers diagram at 0.8x of the SVG size; the SVG keeps every detail at any zoom.
- A pull request that changes a class, a layer boundary or a port updates the model and regenerates the diagrams in the same pull request.
