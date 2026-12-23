import type { StylesheetJson } from './cytoscape'
import { FONT_FAMILY, NODE } from './elements'
import { SYMBOLS } from '@/prototype/comparison/viewStore'
import type { ThemeTokens } from './themeTokens'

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
    // PROTOTYPE: Comparison marks. The symbol is part of a node's label, and is an edge's label.
    {
      selector: 'node.context',
      style: {
        'background-color': tokens.background,
        'background-image-opacity': 0.4,
        color: tokens.mutedForeground,
        'font-weight': 400,
      },
    },
    {
      selector: 'node.group',
      style: {
        shape: 'round-rectangle',
        'corner-radius': '23px',
        'background-color': tokens.border,
        'background-image-opacity': 0,
        'border-color': tokens.mutedForeground,
      },
    },
    ...(['added', 'removed', 'altered'] as const).flatMap((mark) => [
      {
        selector: `node.${mark}`,
        style: {
          'background-color': tokens.comparison[mark].fill,
          'border-color': tokens.comparison[mark].line,
          'border-width': 2,
          color: tokens.foreground,
        },
      },
      {
        selector: `edge.${mark}`,
        style: {
          width: 3,
          'line-color': tokens.comparison[mark].line,
          'target-arrow-color': tokens.comparison[mark].line,
          'z-index': 10,
          label: SYMBOLS[mark],
          color: tokens.comparison[mark].line,
          'font-family': FONT_FAMILY,
          'font-size': 18,
          'font-weight': 700,
          'text-background-color': tokens.background,
          'text-background-opacity': 1,
          'text-background-padding': '2px',
        },
      },
    ]),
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
      style: { 'line-color': tokens.fadedEdge, 'target-arrow-color': tokens.fadedEdge },
    },
    {
      selector: 'edge.traced',
      style: { width: 2, 'line-color': tokens.ring, 'target-arrow-color': tokens.ring },
    },
  ] as StylesheetJson
}
