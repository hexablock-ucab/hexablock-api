# Third-Party Notices and Credits

The team cites every source of code, algorithms, assets and tools that it did not write. Code adapted from a source also carries an `// Adapted from: <title>, <url>` comment where it is used.

## Algorithms and references

| Source | Used for | Where |
|---|---|---|
| — | — | — |

## Development tools (not shipped in the API)

| Tool | License | Used for |
|---|---|---|
| [Ajv](https://ajv.js.org) | MIT | Validates the level files against `docs/schemas/level.schema.json` in `tool/check-levels.mjs` |
| [commitlint](https://commitlint.js.org) | MIT | Checks commit messages (Conventional Commits) |
| [lefthook](https://github.com/evilmartians/lefthook) | MIT | Git hooks |
| [elkjs](https://github.com/kieler/elkjs) 0.12.2 (Eclipse Layout Kernel), vendored in `tool/class-model/vendor/elk.bundled.js` | EPL-2.0 | Lays out the class diagram (ELK Layered, orthogonal routing) in `tool/class-model/` and inside `docs/diagrams/class-explorer.html` |
| [@resvg/resvg-js](https://github.com/yisibl/resvg-js) | MPL-2.0 | Renders the diagram SVGs to PNG in `tool/class-model/generate.mjs` |
| [TypeScript compiler API](https://www.typescriptlang.org) | Apache-2.0 | Reads the declarations of `src/` in `tool/class-model/check-code.mjs` (already a dependency) |
| Diagram renderer of [hexablock-app](https://github.com/hexablock-ucab/hexablock-app) (PR #31, `tool/class-model/`) | MIT (same team) | `uml.mjs`, `layout.mjs`, `drawio.mjs` and the explorer template, adapted to the API |
| [actions/checkout](https://github.com/actions/checkout), [actions/setup-node](https://github.com/actions/setup-node) | MIT | CI |
| [wagoid/commitlint-github-action](https://github.com/wagoid/commitlint-github-action) | MIT | Checks commit messages in CI |
| [amannn/action-semantic-pull-request](https://github.com/amannn/action-semantic-pull-request) | MIT | Checks pull request titles in CI |
