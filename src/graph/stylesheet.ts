import type { StylesheetJson } from './cytoscape'
import { FONT_FAMILY, NODE } from './elements'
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
