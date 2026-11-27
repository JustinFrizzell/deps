// Test-only handle for reading graph state from Playwright. Exposed as `window.__dep2` only when
// `window.__DEP2_TEST__` is set before the app loads (see e2e/support/fixtures.ts).
// Keep this file free of runtime imports: e2e code imports its types.

export interface Point {
  x: number
  y: number
}

export interface NodeSnapshot {
  id: string
  label: string
  classes: string[]
  /** Model position. */
  position: Point
  /** Position in page pixels (the canvas fills the page). */
  renderedPosition: Point
  renderedWidth: number
  renderedHeight: number
  /** The Palette colour from the Colour rules, or null. */
  colour: string | null
  /** Resolved colours (rgb); `stripe` is the card's left colour stripe. */
  colours: { background: string; border: string; text: string; stripe: string }
  borderStyle: string
  fontStyle: string
  /** Width of the selection ring, in model pixels; 0 when there is none. */
  outlineWidth: number
  opacity: number
}

export interface EdgeSnapshot {
  /** Opaque; identify edges by `source` and `target`. */
  id: string
  source: string
  target: string
  classes: string[]
  width: number
  lineColour: string
}

export interface GraphSnapshot {
  /** True once the current graph has been laid out and drawn. */
  ready: boolean
  nodes: NodeSnapshot[]
  edges: EdgeSnapshot[]
  zoom: number
  pan: Point
}

export interface Dep2TestHandle {
  snapshot(): GraphSnapshot
  /**
   * Applies `text` through the store, as the editor's Apply does, without driving the dialog.
   * Resolves once the new graph is drawn.
   */
  apply(text: string): Promise<void>
}

declare global {
  interface Window {
    __DEP2_TEST__?: boolean
    __dep2?: Dep2TestHandle
  }
}
