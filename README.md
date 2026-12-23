# deps

An offline dependency viewer: a single, self-contained `deps.html` that opens from the file
system and shows a left-to-right graph of your entities and their dependencies. Terms follow
[`GLOSSARY.md`](GLOSSARY.md); architecture decisions live in [`docs/adr/`](docs/adr/).

## Download and use

1. Open the [Releases page](https://github.com/JustinFrizzell/deps/releases) and download
   `deps.html` from the latest release's assets.
2. Open the file in any modern browser (double-click it, or drag it into a new browser tab). It
   works fully offline from the file system: no server, install or network access is needed.
3. Hover over the logo in the top bar to see which version you have. The version is also
   embedded in the file as `<meta name="deps-version" content="…">`, so it stays visible after a
   Document is injected into the file. Include it when you report an issue.

## Opening and downloading files

The File menu in the top bar opens and saves files, all offline:

- **Open…** shows the Document from a `.json` file, or the one injected into a viewer `.html` file.
  You can also drop a file anywhere on the window. Neither works during an entity edit or while a
  dialog is open: finish or cancel that first. Scripts in an opened HTML file never run.
- **Download JSON** saves the applied Document as `graph-<date>-<time>.json`, with its text and
  formatting exactly as applied.
- **Download as HTML viewer** saves a copy of the viewer with the applied Document injected, as
  `graph-<date>-<time>.html`. Whoever opens it sees your graph as their Original document, and can
  edit it and download it again.
- **Export PNG…** saves a picture of the graph as currently drawn.

Opening keeps the result as [Local edits](#local-edits), so it survives a reload, and Reset to
original still returns to the Document your file came with. If you already have Local edits, deps
asks before replacing them. A file with Validation errors opens in the editor instead, and the
graph doesn't change until you fix the errors and press Apply.

Both downloads contain the whole Document, even in Focus, including `settings` and any other
properties, but not the theme, selection, Trace mode or Focus. Downloading keeps your Local edits.
Both are disabled while the applied Document has Validation errors. Use the JSON download when the
exact text matters: opening an HTML viewer shows any `\u003c` in the Document as `<`, which means the
same in JSON, trims whitespace around the Document and turns Windows line endings (CRLF) into LF.

## Injecting a Document

To hand someone a file that opens with your graph already loaded, choose Download as HTML viewer in
the File menu: the viewer does the Injection itself. To do it from a pipeline, inject your Document
into a release copy of `deps.html`, from the [Releases page](https://github.com/JustinFrizzell/deps/releases).
Don't use a downloaded viewer as the template: it no longer has the placeholder, and it keeps the
version of the viewer it came from.

A release copy contains this block exactly once:

```html
<script id="deps-document" type="application/json">
  /*DEPS_DATA*/
</script>
```

Replace `/*DEPS_DATA*/` (the first occurrence in the file) with your Document's JSON. While the
placeholder is untouched, the file opens with the default document. Script the Injection with your
own tooling, following two rules:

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

## Comparing two Documents

A pipeline can embed two versions of a Document in one file, so that a pull request reviewer sees
what changed. The file opens straight into a Comparison. It draws only the changed entities and both
ends of every changed Dependency, marked as added (green `+`), removed (red `−`) or altered (amber
`~`). Unchanged entities among them are muted. Differences in formatting, order and Settings are
ignored. A button switches to the full graph of the new version, without marks, and back.

Entities Downstream of a Change are Affected. They collapse into groups such as "15 Affected", one for
each set of changed entities that causes them. Click a group to expand it, or find an entity inside it
with search. Links that a longer path already implies are left out.

Hover a group to see what it reaches. Its card names the changed entities that cause it, then lists the
final entities, such as dashboards, which nothing else depends on. Final entities outside the group are
listed apart. Those in between are folded away.

**Structure only** is on by default. It hides Changes to descriptions, other properties, and whether
an entity is documented, along with anything they affect, and says how many it hides. Turn it off to
see every Change. Altered properties then make Downstream entities Affected; altered descriptions and
documentation Changes don't.

An entity that is probably just renamed shows as one altered entity rather than one removed and one
added. Its card says "Likely renamed" and gives both names, and search finds it by either. That needs
one removed and one added entity, both documented, with exactly the same dependencies and dependents,
and no other possible match. Entities with no links are never matched, and nor are two linked entities
renamed together, as each then has a differently named dependency or dependent. A rename makes nothing
Affected.

In a Comparison, the Detail card shows an entity's old and new values together, including those that
Structure only hides from the graph. It also lists the changed entities that the entity is Downstream
of and says how many it affects, both as the graph currently shows them.

When there is nothing to draw, a message says why: there are no Changes, or **Structure only** hides
them all. Versions with Validation errors can't be compared. If only the old version has them, the
file shows the full graph of the new one. If the new version has them, the file lists them and draws
no graph. If a file has an old version but no new one, it says that the new one is missing.

Beside the block above, a release copy contains a second one, also exactly once:

```html
<script id="deps-before-document" type="application/json">
  /*DEPS_BEFORE_DATA*/
</script>
```

Replace `/*DEPS_BEFORE_DATA*/` with the old version of the Document and `/*DEPS_DATA*/` with the new
one. Follow the same two rules as for an Injection, and replace `/*DEPS_BEFORE_DATA*/` first. That
way, neither Document's own text can be mistaken for a placeholder. For example, in Node:

```js
const html = fs.readFileSync('deps.html', 'utf8')
const embed = (page, placeholder, document) => {
  const json = JSON.stringify(document).replace(/</g, '\\u003c')
  return page.replace(placeholder, () => json)
}
const withBefore = embed(html, '/*DEPS_BEFORE_DATA*/', beforeDocument)
fs.writeFileSync('comparison.html', embed(withBefore, '/*DEPS_DATA*/', afterDocument))
```

While the second placeholder is untouched, or its block is empty, the file is an ordinary viewer.

A Comparison is read-only: it has no JSON editor, entity editing, Settings or Open…, and dropped
files are ignored. The rest of the File menu works: Download JSON saves the new version, Download as
HTML viewer saves a copy with both versions that opens as the same Comparison, and Export PNG… saves
the graph as currently drawn. Opening a Comparison file in an ordinary viewer opens only the new
version.

A Comparison uses the new version's Settings, and neither reads nor changes Local edits.
Search, Trace modes, Focus and the theme work as usual.

## Local edits

Applied changes, and Documents you open from a file, are saved in the browser as Local edits, so
they survive a reload. They're kept per Original document (the injected Document, or the default),
keyed by a hash of its content, for the 20 most recently used documents. A file injected with new
data therefore starts fresh. Each file from Download as HTML viewer also has an ID of its own in the
key, so it starts without Local edits even in the browser it was downloaded from.

When a file opens with Local edits, a "Local edits · Reset to original" indicator shows at the
bottom left. Reset to original asks for confirmation, then discards the Local edits. The theme
choice is saved for all files.

If your latest edits can't be saved, for example because browser storage is full, deps warns you and
suggests downloading a copy. It also removes the outdated saved version, so a reload returns to the
Original document rather than to older edits. The warning goes away once a later save works or you
reset to the original. If the browser blocks storage entirely, deps still works but warns that edits
won't be saved.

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

| Command                                                | What it does                                                                                  |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `pnpm install`                                         | Install dependencies.                                                                         |
| `pnpm dev`                                             | Start the Vite dev server with hot reload (no CSP in dev).                                    |
| `pnpm build`                                           | Build `dist/deps.html`. Fails unless the output is one self-contained file.                   |
| `pnpm test`                                            | Run the Vitest unit tests (the domain interface and the layout calculation).                  |
| `pnpm e2e`                                             | Run Playwright in Chromium against the built `dist/deps.html` over `file://`. Build first.    |
| `pnpm e2e:all`                                         | The same tests in Chromium, Firefox and WebKit. For one browser, add e.g. `--project=webkit`. |
| `pnpm bench`                                           | Build, then time the main interactions on a realistic document. Not run in CI.                |
| `pnpm lint`                                            | ESLint (including the architecture boundaries) and a Prettier check.                          |
| `pnpm typecheck`                                       | Type-check all projects, including the DOM-free domain core.                                  |
| `pnpm format`                                          | Format everything with Prettier.                                                              |
| `pnpm exec playwright install chromium firefox webkit` | One-off: install the three browser engines the e2e tests use.                                 |

CI (`.github/workflows/ci.yml`) runs lint, type-check, Vitest, the build and Playwright on every
pull request and push to `main`. Pull requests run Playwright in Chromium only; pushes to `main` and
releases run it in all three browsers, as parallel jobs. A new push to a pull request cancels its
previous run. Before merging a change that may behave differently between
browsers, run `pnpm e2e:all`.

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
- `src/store/`: the Zustand store (`useAppStore`) with document, comparison, open, view and
  preferences slices.
- `src/features/`: one folder per feature (top bar, editor, settings, …). Features drive the
  graph only through `GraphController` and the store.
- `src/platform/`: browser integration such as storage, the injected documents, and opening and
  downloading files.
- `src/app/`: the shell that composes features.
- `src/components/ui/`: shadcn components, added with `pnpm dlx shadcn@latest add <name>`.

### End-to-end tests

Specs live in `e2e/` and use the `app` fixture from `e2e/support/fixtures.ts`:
`app.open()` loads the built file and waits for the first layout, `app.graph()` returns a
snapshot of nodes, edges and the viewport through the graph adapter's test-only handle
(`window.__deps`, only exposed when the test sets `window.__DEPS_TEST__`),
`app.apply(text)` applies a document through the same handle (bypassing the editor) and
waits for the layout, and `app.networkRequests` / `app.errors` collect network requests and console errors.
`e2e/support/inject.ts` makes copies of the built file with one Document injected, or with both
Documents of a Comparison.
`e2e/support/largeDocument.ts` generates a deterministic large document for layout budget tests.
`e2e/support/enterprise/` generates a realistic 500-entity analytics estate from a hand-written
catalogue.

### Performance benchmark

`pnpm bench` opens the built file with the enterprise document injected, in Chromium with a 4x CPU
slowdown, and prints median timings against their targets (also written to
`test-results/bench.json`). Compare runs only from the same machine, with nothing else running. Set
`BENCH_SIZES` (multiples of 500, default `500,1000,2000`), `BENCH_REPEATS` (default 5) or
`BENCH_CPU` (default 4) to change a run.
