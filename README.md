# deps

An offline dependency viewer: a single, self-contained `deps.html` that opens from the file
system and shows a left-to-right graph of your entities and their dependencies. Terms follow
[`GLOSSARY.md`](GLOSSARY.md); architecture decisions live in [`docs/adr/`](docs/adr/).

## Download and use

1. Open the [Releases page](https://github.com/JustinFrizzell/deps/releases) and download
   `deps.html` from the latest release's assets.
2. Open the file in any modern browser (double-click it, or drag it into a browser window). It
   works fully offline from the file system: no server, install or network access is needed.
3. Hover over the logo in the top bar to see which version you have. The version is also
   embedded in the file as `<meta name="deps-version" content="…">`, so it stays visible after a
   Document is injected into the file. Include it when you report an issue.

## Injecting a Document

To hand someone a file that opens with your graph already loaded, inject your Document into
`deps.html`. The file contains this block exactly once:

```html
<script id="deps-document" type="application/json">
  /*DEPS_DATA*/
</script>
```

Replace `/*DEPS_DATA*/` (the first occurrence in the file) with your Document's JSON. While the
placeholder is untouched, the file opens with the default document. No injection tool ships with
deps; script it with your own tooling, following two rules:

- **Escape every `<` as `\u003c`** in the JSON, so that data such as `</script>` can't end the
  block early. `JSON.parse` reads `\u003c` back as `<`.
- **Insert the JSON literally.** Most string-replace functions treat `$` sequences in the
  replacement specially, so pass a replacer function rather than a string.

For example, in Node:

```js
const html = fs.readFileSync('deps.html', 'utf8')
const json = JSON.stringify(myDocument).replace(/</g, '\\u003c')
fs.writeFileSync(
  'my-graph.html',
  html.replace('/*DEPS_DATA*/', () => json),
)
```

If the injected Document is invalid, the file opens with the editor showing the errors and an
empty graph.

## Local edits

Applied changes are saved in the browser as Local edits, so they survive a reload. They're kept
per Original document (the injected Document, or the default), keyed by a hash of its content, for
the 20 most recently used documents. A file injected with new data therefore starts fresh.

When a file opens with Local edits, a "Local edits · Reset to original" indicator shows at the
bottom left. Reset to original asks for confirmation, then discards the Local edits. If the
browser blocks storage, deps still works but warns that edits won't be saved. The theme choice is
saved for all files.

## Settings

The Settings button in the top bar changes how the graph looks. Changes apply live and are
written into the Document's `settings` object as overrides of the defaults only, so you can also
edit them in the JSON editor. Settings are disabled while the applied document has Validation
errors:

| Key              | Value                                                                     | Default                       |
| ---------------- | ------------------------------------------------------------------------- | ----------------------------- |
| `fileExtensions` | Suffixes that don't split a Display name, e.g. `[".csv"]` (replaces list) | `.xlsx .csv .json …` (17)     |
| `colourRules`    | Six `{ "colour", "match", "enabled" }` rules, one per Palette colour      | bronze, silver, gold matching |

A bad value is reported as a Warning and the default is used instead. Unknown keys are kept.

## Releasing

Releases use semver tags. Set `version` in `package.json`, commit, then push a matching tag
(for example `git tag v1.0.0 && git push origin v1.0.0`; pre-release tags such as `v1.1.0-rc.1`
are published as pre-releases). The release workflow (`.github/workflows/release.yml`) checks that
the tag matches `package.json`, runs lint, type-check, Vitest, the build and Playwright, and then
attaches `dist/deps.html` to a new GitHub Release. The build embeds the `package.json` version as
the `deps-version` meta tag, which the logo tooltip reads.

## Development

Requires Node 24+ and pnpm (the version is pinned in `package.json`).

| Command                                                | What it does                                                                   |
| ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `pnpm install`                                         | Install dependencies.                                                          |
| `pnpm dev`                                             | Start the Vite dev server with hot reload (no CSP in dev).                     |
| `pnpm build`                                           | Build `dist/deps.html`. Fails unless the output is one self-contained file.    |
| `pnpm test`                                            | Run the Vitest unit tests (the domain interface and the layout interface).     |
| `pnpm e2e`                                             | Run Playwright against the built `dist/deps.html` over `file://`. Build first. |
| `pnpm bench`                                           | Build, then time the main interactions on a realistic document. Not run in CI. |
| `pnpm lint`                                            | ESLint (including the architecture boundaries) and a Prettier check.           |
| `pnpm typecheck`                                       | Type-check all projects, including the DOM-free domain core.                   |
| `pnpm format`                                          | Format everything with Prettier.                                               |
| `pnpm exec playwright install chromium firefox webkit` | One-off: install the three browser engines the e2e tests use.                  |

CI (`.github/workflows/ci.yml`) runs lint, type-check, Vitest, the build and Playwright on every
push and pull request.

### Module layout (ADR 0002)

- `src/domain/`: the pure domain core. No React, DOM or Cytoscape (enforced by ESLint and by
  `tsconfig.domain.json`, which has no DOM types). Entry point `src/domain/index.ts`.
- `src/graph/`: the graph adapter, the only importer of Cytoscape. `GraphCanvas`, the
  `useCytoscape` hook, `GraphController` (via `GraphProvider`/`useGraphController`), the async
  `layout(graph) → Promise<positions>` interface, and the test-only handle. Layout uses dagre's
  `network-simplex` ranker up to 500 entities (Undocumented entities included) and `tight-tree`
  above that, with a "Laying out…" overlay. It runs in an inlined web worker, or on the main
  thread where workers are blocked. `@dagrejs/dagre` is pinned because newer versions arrange
  some graphs differently.
- `src/store/`: the Zustand store (`useAppStore`) with document, view and preferences slices.
- `src/features/`: one folder per feature (top bar, editor, settings, …). Features drive the
  graph only through `GraphController` and the store.
- `src/platform/`: browser integration such as storage and the injected document.
- `src/app/`: the shell that composes features.
- `src/components/ui/`: shadcn components, added with `pnpm dlx shadcn@latest add <name>`.

### End-to-end tests

Specs live in `e2e/` and use the `app` fixture from `e2e/support/fixtures.ts`:
`app.open()` loads the built file and waits for the first layout, `app.graph()` returns a
snapshot of nodes, edges and the viewport through the graph adapter's test-only handle
(`window.__deps`, only exposed when the test sets `window.__DEPS_TEST__`),
`app.apply(text)` applies a document through the same handle (bypassing the editor) and
waits for the layout, and `app.networkRequests` / `app.errors` collect network requests and console errors.
`e2e/support/largeDocument.ts` generates a deterministic large document for layout budget tests.
`e2e/support/enterprise/` generates a realistic 500-entity analytics estate from a hand-written
catalogue.

### Performance benchmark

`pnpm bench` opens the built file with the enterprise document injected, in Chromium with a 4x CPU
slowdown, and prints median timings against their targets (also written to
`test-results/bench.json`). Compare runs only from the same machine, with nothing else running. Set
`BENCH_SIZES` (multiples of 500, default `500,1000,2000`), `BENCH_REPEATS` (default 5) or
`BENCH_CPU` (default 4) to change a run.
