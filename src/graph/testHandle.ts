// Test-only handle for reading graph state from Playwright. Exposed as `window.__deps` only when
// `window.__DEPS_TEST__` is set before the app loads (see e2e/support/fixtures.ts).
// Keep this file free of runtime imports: e2e code imports its types.
import type { Dependency, Mark } from '../domain/types'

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
  /** What a Comparison says happened to the entity, or null. */
  mark: Mark | null
  /** Whether a Comparison draws the entity only as the unchanged end of a changed Dependency. */
  muted: boolean
  /** The entities in a collapsed group of Affected ones, or null for an entity. */
  members: string[] | null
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
  /** What a Comparison says happened to the Dependency, or null. */
  mark: NonNullable<Dependency['mark']> | null
  /** The text drawn on the edge: a mark's symbol, or empty. */
  label: string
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

export interface DepsTestHandle {
  /** The same as `snapshot().ready`, without the cost of a snapshot. */
  isReady(): boolean
  snapshot(): GraphSnapshot
  /**
   * Applies `text` through the store, as the editor's Apply does, without driving the dialog.
   * Resolves once the new graph is drawn.
   */
  apply(text: string): Promise<void>
}

declare global {
  interface Window {
    __DEPS_TEST__?: boolean
    __deps?: DepsTestHandle
  }
}
