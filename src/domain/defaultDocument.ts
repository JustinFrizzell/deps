import type { Document } from './types'

const DEFAULT_DOCUMENT: Document = {
  entities: [
    {
      name: 'start.welcome',
      description:
        'Welcome to deps — an offline dependency graph viewer. Hover any node to inspect its details, drag to pan, and scroll to zoom.',
      dependencies: ['input.your_data.json'],
      try_it:
        "Hover input.your_data.json on the left: it isn't listed in entities, so it appears as an Undocumented entity and keeps .json in its Display name.",
      shortcuts: '+ / - zoom · 0 reset to fit · Esc clears selection',
    },
    {
      name: 'explore.search',
      description:
        'Click the search bar at the top to browse every entity alphabetically, or type to filter and highlight matches on the canvas.',
      dependencies: ['start.welcome'],
      try_it:
        'Focus the blank search box to see all entities, then pick one to select and centre it.',
    },
    {
      name: 'explore.trace_modes',
      description:
        'Click any node to select it, then toggle a Trace mode in the bottom-right toolbar to highlight its lineage across the graph.',
      dependencies: ['start.welcome'],
      shortcuts: 'A Upstream · D Downstream · W Both directions · S All connected',
      try_it:
        'Select this node and press A, D, W, and S — each mode highlights a different subset.',
    },
    {
      name: 'explore.focus',
      description:
        'Narrows the canvas to only the currently highlighted entities and their dependencies, laid out cleanly on their own.',
      dependencies: ['explore.search', 'explore.trace_modes'],
      shortcuts: 'F to enter or exit Focus',
      try_it: 'Trace a node or run a search, then press F to Focus on just those entities.',
    },
    {
      name: 'explore.detail_card',
      description:
        "Shows an entity's namespace, description, dependencies, and any extra JSON properties. Click the pin to lock it while exploring.",
      dependencies: ['explore.trace_modes'],
      try_it: "Drag this card by its header, or pin it so hovering other nodes won't replace it.",
    },
    {
      name: 'customise.colour_rules',
      description:
        'Colour-code nodes by matching text in their full name. Priority order determines which colour wins when several rules match.',
      dependencies: ['start.welcome'],
      where: 'Top bar → Settings',
      try_it: 'Open Settings to reorder rules, toggle colours, or add a rule for bronze or silver.',
    },
    {
      name: 'customise.edit_data',
      description:
        'Edit the document JSON directly in the built-in editor. Applied changes are saved as Local edits in your browser until you reset.',
      dependencies: ['customise.colour_rules'],
      where: 'Top bar → Edit data',
      try_it: "Open Edit data to inspect this demo's JSON and try adding a new entity.",
    },
    {
      name: 'share.export_png',
      description:
        'Export the full graph — or the current Focus view — as a crisp PNG image for docs, slides, or reviews.',
      dependencies: [],
      where: 'Top bar → Export PNG',
    },
    {
      name: 'share.offline_viewer',
      description:
        'deps is a single self-contained HTML file with no server or network calls. Pipelines can inject your own JSON directly into deps.html.',
      dependencies: ['share.export_png'],
      docs: 'https://github.com/JustinFrizzell/deps',
    },
  ],
  settings: {
    colourRules: [
      { colour: 'blue', match: 'start.', enabled: true },
      { colour: 'teal', match: 'explore.', enabled: true },
      { colour: 'purple', match: 'customise.', enabled: true },
      { colour: 'gold', match: 'share.', enabled: true },
      { colour: 'bronze', match: '', enabled: false },
      { colour: 'silver', match: '', enabled: false },
    ],
  },
}

/** Shown when nothing was injected and there are no Local edits. */
export const DEFAULT_DOCUMENT_TEXT = JSON.stringify(DEFAULT_DOCUMENT, null, 2)
