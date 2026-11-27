# Pure domain core, with Cytoscape behind an adapter and layout behind an async interface

All document behaviour lives in `src/domain/` as pure TypeScript with no React, Cytoscape or DOM imports, enforced by a lint rule. That covers parsing, validation with text ranges, deriving undocumented entities, upstream/downstream, display names, settings merging, colour rules and search. Only `src/graph/` may import Cytoscape. It consumes store state and exposes a small `GraphController` (`fit`, `zoomBy`, `centre`, `resetLayout`). Layout is called as `layout(graph) → Promise<positions>`, so the main-thread cytoscape-dagre call can later be replaced by a web worker without changes elsewhere.

## Considered options

- **A schema library such as zod** for validation: rejected, because it loses the source positions the editor needs. The validator is hand-written over the `jsonc-parser` syntax tree.
- **react-cytoscapejs**: rejected in favour of a hand-rolled `useCytoscape` hook, which gives control over batching, layout timing and restyling.
- **A plugin registry** for settings, panels and controls: deferred until a second kind of extension exists. Until then, features are folders composed by the app shell.
