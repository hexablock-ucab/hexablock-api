# Diagrams

Mandatory diagrams (assignment §4, requirement C-11). Each one is kept as an **editable source** in this folder and exported as a high-resolution PNG that the README embeds.

| Diagram | Must show | Source | Export | Status |
|---|---|---|---|---|
| Class diagram | The main classes (entities, use cases, repositories, services, presenters); generic types in UML template notation and how each variant instantiates them; inheritance, implementation, association, aggregation and composition; the Clean layer of each class (color or stereotype); the design patterns. No low-level UI widgets. | [`class-model.json`](class-model.json) → [`class-diagram.drawio`](class-diagram.drawio) | [`class-diagram.png`](class-diagram.png), [`class-diagram.svg`](class-diagram.svg) | Available, generated |
| Clean Architecture layers | The four concentric layers with their main components, dependency arrows pointing to the center, a color legend, and the ports and adapters between layers. | [`class-model.json`](class-model.json) → [`clean-architecture.drawio`](clean-architecture.drawio) | [`clean-architecture.png`](clean-architecture.png), [`clean-architecture.svg`](clean-architecture.svg) | Available, generated |
| Entity-relationship (supporting, not required by C-11) | The PostgreSQL tables with columns, types, primary, foreign and unique keys, the module that owns each table and the cardinality of each relationship, as fixed in `docs/domain-model.md` §4 (D4). | [`er-diagram.puml`](er-diagram.puml) | [`er-diagram.png`](er-diagram.png) | Available |

The class diagram and the layers diagram are required in both repositories (C-11).

## Legend (colors of assignment §4.2)

Every class in the class diagram shows its layer with a color and a mark; the colors follow assignment §4.2:

| Layer | Color | Mark | Contents |
|---|---|---|---|
| Domain (entities) | Yellow | Triangle | Aggregate roots, entities, value objects, level-schema validators |
| Application (use cases) | Purple | Square | Use cases and their input ports, the aspects, the read and request models |
| Ports | Green | `◄` input, `►` output | Interfaces at the border of the application layer: an input (driving) port is marked `◄`, an output (driven) port `►` |
| Infrastructure (interface adapters, frameworks and drivers) | Blue | Circle | View models, controllers, repository implementations, adapters to external services |

The Clean layers diagram keeps the four rings the assignment requires (§3.4); the class diagram uses this legend, so blue covers both outer rings.

## Stereotypes and UML style

- **The profile of the diagram** (the legend lists it). The API uses tactical DDD (C-32, ADR-0009), so the domain classes carry its stereotypes: `«AggregateRoot»` on the roots (`UserAccount`, `PlayerProgress`, `LevelDefinition`), `«Entity»` on a class with identity (the parts of an aggregate with an identity of their own, and `Game`, the read-only catalog entity that belongs to no aggregate) and `«ValueObject»` on the classes compared by value. The domain also draws `«Error»` on its errors, `«interface»` on `LevelSchemaValidator` and `GridTopology`, and no stereotype on the validators, their registry and `HexTopology`, whose role is the GoF Strategy named in their notes. There are no domain service, domain event or factory stereotypes, because the model has none. Decision 19 of the notation corrections (no `«Entity»`) is a rule of hexablock-app, which does not use DDD; it does not apply here.
- **Aggregates:** the root owns the parts of its aggregate by composition (filled diamond on the whole/root side only). A reference to another aggregate is a private attribute holding its identity (`- userId: UserId`), with no association line to the other root.
- **Repositories:** one per aggregate. The port is an `«interface»` named after its aggregate (`ProgressRepository`); the adapter carries `«Adapter»` and realizes the port.
- **Other classes** carry the role they play, as the table of `AGENTS.md` §4 names it: `«interface»` for ports, `«UseCase»`, `«Aspect»`, `«ReadModel»`, `«RequestModel»`, `«ResponseModel»`, `«Controller»`, `«Guard»`, `«Interceptor»`, `«ExceptionFilter»`, `«Adapter»`, `«Mapper»` and `«Framework»`.
- **GoF patterns** are named in a note attached to the participating classes (pattern and role, for example "Strategy: concrete strategy"), so they do not mix with the stereotypes.
- **Notation:** standard UML 2.5 class diagram notation.
- **Members:** attributes are private (`-`, for example `- value: Integer`), static ones included, without `{readOnly}` modifiers, and without nullable `?` or `[0..1]` multiplicity suffixes. Types are written as UML writes them: no `readonly`, `Readonly<…>`, `| null` or `| undefined`; a function type is `(A) → B` and an anonymous object type `object` (one function, `umlType` in `uml.mjs`, writes them for the drawing and for the comparison with the code). Operations show their visibility, parameters, and explicit return type, including `: void` for operations that return nothing. There are no setters. Operations cover business behaviors, rule queries, and named static reconstruction methods (`restore(...)`). Constructors are drawn with their parameters and without the `«create»` stereotype. Static members are underlined on every line they take, a wrapped signature is indented, and abstract members are in italics.
- **Generics:** a generic class shows the names of its type parameters in the dashed box that crosses its top-right corner (the bounds are in `docs/domain-model.md`). Every use with concrete arguments is a `«bind»`: a dashed line with an open arrowhead to the template (UML 2.5, 9.3.4), labelled at its start `«bind» <TInput = SyncProgressInput, TOutput = GameProgressOutput>`, with `=`. Each input port `I<Name>UseCase` binds `IUseCase`, and its use case only realizes the port; `PaginatedResponse<T>` gets one `«bind»` per concrete use. A binding is never drawn as a realization.
- **Errors:** no line goes to an error class; an operation that raises one shows it as `{exception ValidationError}` after its return type (Larman 7.6). The error classes are drawn once, with their generalization.
- **Relations:** generalization (solid line, hollow triangle), realization of an interface (dashed line, hollow triangle), association (solid line, open arrowhead, with the role name and multiplicity at the target), aggregation and composition (hollow or filled diamond on the whole side only, no arrowhead, and only the multiplicity at the part). Do not draw `«use»` dependency arrows. Every line meets its box at a right angle.
- **Completeness:** every class and interface of `src/` appears in one class diagram, the Nest modules excepted: they are the composition root, framework wiring with no behaviour of their own. A note in the frameworks band names them and says where the aspects are applied (`decorateUseCase()`: Logging → Resilient → Authorizing → use case), and the layers diagram draws them as chips. The README embeds that single diagram.
- **Layout:** one band per layer; inside it `src/shared` comes first and the modules follow, packed into rows so the whole diagram stays close to square and readable at README size. A module that another module of the same layer uses sits in an earlier row, so every line still points up.

## How the diagrams are made

- **One source:** [`class-model.json`](class-model.json) lists every class, interface and enumeration of `src/` (`classes`), every data-only interface and type alias (`records`, used as types in the signatures and not drawn as boxes), the classes left out with their reason (`exclusions`: the Nest modules, drawn in the layers diagram as the composition root) and the rules the code breaks today (`knownContradictions`).
- **One engine:** `node tool/class-model/generate.mjs` lays out the class diagram with ELK Layered and orthogonal routing (one band per layer, one container per module) and draws the class diagram and the layers diagram from the same model. It writes the SVG, a high-resolution PNG and an editable draw.io file of each diagram. The renderer is the one of hexablock-app PR #31.
- **Checked by programs, not by eye** (CI and the `pre-push` hook):
  - `generate.mjs --check` fails when a generated file is out of date, or when the drawing or the model breaks a rule. Each kind of defect has its check:

    | Defect | Check |
    |---|---|
    | A line crosses a class box, its own included | `linesThroughBoxes` |
    | A line crosses a template box, a pattern note or the composition-root note | `linesThroughDecorations` |
    | A line runs along a box border, or meets its box at an angle other than 90° | `linesAlongBorders` |
    | A line turns less than a marker's length before its triangle, arrowhead or diamond | `shortEnds` |
    | Two lines of different relations end on one spot of a box, so their markers overlap | `sharedEnds` |
    | A line crosses the title of a band or of a module's container | `linesThroughTitles` |
    | A label touches a box, a note, a line end or another label, or floats away from its line | `labelCollisions` (a label that hides a line under its opaque ground, when no free place exists beside its own line, is a warning) |
    | A role or «bind» label lies far from the end it names | `labelsFarFromEnd` |
    | Two boxes of the layers diagram overlap; a box leaves its ring; an arrow crosses a box; the outer ring crosses a sector title | `overlappingChips`, `chipsOutsideRing`, `linesThroughChips` (every bend of a route), `titlesOnRing` |
    | A box of the layers diagram has no line | `floatingChips` |
    | A public attribute (static ones included), `{readOnly}`, `?` or `[0..1]`, an interface with attributes | `rules.mjs`: `public-attribute`, `attribute-notation`, `interface-attribute` |
    | TypeScript syntax in a drawn type (`readonly`, `Readonly<…>`, `| null`, `| undefined`, `=>`, `{…}`) | `rules.mjs`: `typescript-syntax` |
    | A binding drawn as a realization; a generic used with concrete arguments without its `«bind»` | `rules.mjs`: `bind-as-realization`, `generic-without-bind` |
    | A dependency arrow, an empty class, data without a data stereotype, an operation without return type, an unused type parameter, an abstract class without subclass, an unrealized interface, a class without relations, a line to an error, an outward relation | `rules.mjs` |
    | A known contradiction that no longer happens | `classify`: `stale-contradiction` |

  - `check-code.mjs` reads `src/` with the TypeScript compiler API and compares it with the model in both directions: classes and their module, layer and folder, type parameters and bounds, generalizations and realizations, attributes with type and visibility (the private static constants included), constructors, public operations with parameters and return type, and the field, heritage clause or use that backs each relation. Every difference names its file and line.
- A known contradiction is drawn as the code is, reported as a warning and listed in the pull request: the diagram never hides what the code does. Each entry names its class, rule and member, so it excuses that one violation and no other, and it becomes an error once the code no longer breaks the rule.
- Export: the PNG of the class diagram at 1.15x (about 5 MB) and the layers diagram at 0.8x of the SVG size; the SVG keeps every detail at any zoom.
- A pull request that changes a class, a layer boundary or a port updates the model and regenerates the diagrams in the same pull request.

## Files in this folder

| File | What it is | How it is made |
|---|---|---|
| `class-model.json` | The class model: source of the two generated diagrams and of the check against `src/` | By hand; `node tool/class-model/check-code.mjs` compares it with the code |
| `class-diagram.png`, `.svg`, `.drawio` | The class diagram: the image of the README, the vector image and the editable source | `node tool/class-model/generate.mjs` |
| `clean-architecture.png`, `.svg`, `.drawio` | The Clean Architecture layers diagram, in the same three formats | `node tool/class-model/generate.mjs` |
| `er-diagram.puml`, `.png` | The entity-relationship diagram (supporting) | PlantUML, from the `.puml` |

Regenerate the diagrams with `npm run diagrams` and check them with `npm run check:class-model`.
