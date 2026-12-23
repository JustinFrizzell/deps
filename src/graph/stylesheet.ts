import type { StylesheetJson } from './cytoscape'
import { FONT_FAMILY, NODE } from './elements'
import { MARK_SYMBOLS } from '@/lib/marks'
import type { ThemeTokens } from './themeTokens'

const MARKS = ['added', 'removed', 'altered'] as const

export function buildStylesheet(tokens: ThemeTokens): StylesheetJson {
  return [
    {
      selector: 'node',
      style: {
        shape: 'round-rectangle',
        'corner-radius': NODE.cornerRadius,
        width: 'data(width)',
        height: 'data(height)',
        'background-color': tokens.card,
        'border-color': tokens.border,
        'border-width': 1,
        'background-image': 'data(stripe)',
        'background-width': NODE.stripe,
        'background-height': '100%',
        'background-position-x': 0,
        'background-position-y': 0,
        'background-clip': 'node',
        'background-image-containment': 'inside',
        label: 'data(label)',
        color: tokens.foreground,
        'font-family': FONT_FAMILY,
        'font-size': 'data(fontSize)',
        'font-weight': 600,
        'line-height': NODE.lineHeight,
        'text-wrap': 'none',
        'text-justification': 'center',
        'text-valign': 'center',
        'text-halign': 'center',
        'text-margin-x': NODE.stripe / 2,
        'min-zoomed-font-size': 6,
        'overlay-opacity': 0,
      },
    },
    {
      selector: 'edge',
      style: {
        'curve-style': 'round-taxi',
        'taxi-direction': 'horizontal',
        'taxi-radius': 6,
        'taxi-turn-min-distance': 12,
        'target-arrow-shape': 'triangle',
        'arrow-scale': 0.8,
        width: 1.25,
        'line-color': tokens.edge,
        'target-arrow-color': tokens.edge,
      },
    },
    {
      selector: 'node.undocumented',
      style: {
        'background-color': tokens.undocumentedFill,
        'background-image-opacity': 0.5,
        'border-style': 'dashed',
        'border-width': 1.5,
        color: tokens.mutedForeground,
        'font-style': 'italic',
      },
    },
    {
      selector: 'node.muted',
      style: {
        'background-color': tokens.background,
        'background-image-opacity': 0.4,
        color: tokens.mutedForeground,
        'font-weight': 400,
      },
    },
    {
      selector: 'node[mark]',
      style: {
        'border-width': 2,
        color: tokens.foreground,
        'background-image': 'data(markedImages)',
        'background-image-opacity': [1, 1],
        'background-width': [NODE.stripe, NODE.badge],
        'background-height': ['100%', '100%'],
        'background-position-x': ['0%', '100%'],
        'background-position-y': ['0%', '0%'],
        'background-clip': ['node', 'node'],
        'background-image-containment': ['inside', 'inside'],
        'text-margin-x': (NODE.stripe - NODE.badge) / 2,
      },
    },
    ...MARKS.flatMap((mark) => [
      {
        selector: `node[mark = "${mark}"]`,
        style: {
          'background-color': tokens.marks[mark].fill,
          'border-color': tokens.marks[mark].line,
        },
      },
      {
        selector: `edge[mark = "${mark}"]`,
        style: {
          width: 3,
          'line-color': tokens.marks[mark].line,
          'target-arrow-color': tokens.marks[mark].line,
          // Above unchanged Dependencies that share part of its path.
          'z-index': 1,
          color: tokens.marks[mark].line,
          'font-family': FONT_FAMILY,
          'font-size': 20,
          'font-weight': 700,
          'text-background-color': tokens.background,
          'text-background-opacity': 1,
          'text-background-padding': '2px',
          'text-background-shape': 'round-rectangle',
        },
      },
      {
        selector: `edge[mark = "${mark}"][symbolEnd = "source"]`,
        style: { 'source-label': MARK_SYMBOLS[mark], 'source-text-offset': 20 },
      },
      {
        selector: `edge[mark = "${mark}"][symbolEnd = "target"]`,
        style: { 'target-label': MARK_SYMBOLS[mark], 'target-text-offset': 20 },
      },
    ]),
    {
      selector: 'edge[arc]',
      style: {
        'curve-style': 'unbundled-bezier',
        'control-point-distances': 'data(arc)',
        'control-point-weights': 0.5,
        'edge-distances': 'node-position',
      },
    },
    {
      selector: 'node[members]',
      style: {
        'corner-radius': `${NODE.height / 2}px`,
        'background-color': tokens.border,
        'background-image': 'none',
        'border-color': tokens.mutedForeground,
        'border-width': 1.5,
        'text-margin-x': 0,
      },
    },
    {
      selector: 'node.matched',
      style: { 'border-color': tokens.ring, 'border-width': 2 },
    },
    {
      selector: 'node.faded',
      style: {
        'background-color': tokens.fadedFill,
        'background-image-opacity': 0.15,
        'border-color': tokens.fadedText,
        color: tokens.fadedText,
      },
    },
    {
      selector: 'node.faded[mark]',
      style: { 'background-image-opacity': [0.15, 0.15] },
    },
    {
      selector: 'node.selected',
      style: {
        'outline-width': 2,
        'outline-color': tokens.ring,
        'outline-offset': 3,
        'outline-opacity': 1,
      },
    },
    {
      selector: 'edge.faded',
      style: {
        'line-color': tokens.fadedEdge,
        'target-arrow-color': tokens.fadedEdge,
        color: tokens.fadedText,
        'z-index': 0,
      },
    },
    {
      selector: 'edge.traced',
      style: { width: 2, 'line-color': tokens.ring, 'target-arrow-color': tokens.ring },
    },
    // A traced Change is widened but keeps its mark's colour.
    ...MARKS.map((mark) => ({
      selector: `edge.traced[mark = "${mark}"]`,
      style: {
        width: 4.5,
        'line-color': tokens.marks[mark].line,
        'target-arrow-color': tokens.marks[mark].line,
      },
    })),
  ] as StylesheetJson
}
