# Ship the viewer as one self-contained offline HTML file

The viewer has to open by double-clicking a file, with no server and no network access, and a pipeline must be able to embed a document in it. We therefore build everything (JS, CSS, fonts, icons, the Cytoscape extensions) into a single `index.html` using Vite and `vite-plugin-singlefile`, with a strict build-time CSP (`default-src 'none'`). The document travels in an inert `<script id="deps-document" type="application/json">` block.

## Consequences

- Nothing can be lazy-loaded from sibling files and no CDN can be used. Any web worker must be inlined (`?worker&inline`).
- localStorage is shared by every `file://` page, so local edits are keyed by a content hash of the original document, plus a unique ID in each copy the viewer downloads of itself.
- The real artifact is tested by opening `dist/index.html` over `file://` (Playwright), not through `vite preview`.
