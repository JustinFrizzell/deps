import type { Document } from './types'

const DEFAULT_DOCUMENT: Document = {
  entities: [
    {
      name: 'start.start_here',
      description:
        'This is a dependency graph viewer, currently graphing its own tutorial. Hover a node to read its card, drag the canvas to pan, and scroll to zoom.',
      dependencies: ['input.your_data.json'],
      try_it:
        'Hover your_data.json on the left. This node depends on it, but nobody wrote an entry for it, so it shows as Undocumented.',
      shortcuts: '+ / - zoom · 0 reset to fit · Esc clears the selection, then closes the card',
    },
    {
      name: 'explore.search',
      description:
        'Click the search bar to list every entity from A to Z, or start typing to light up the matches on the canvas. Picking one takes you there and clears the search.',
      dependencies: ['start.start_here'],
      try_it: 'Search for "custom". Matching uses the full name, so every customise node turns up.',
      shortcuts: 'Enter picks the first match · Esc clears the search',
    },
    {
      name: 'explore.trace_modes',
      description:
        'Select a node, then pick a Trace mode at the bottom right. Upstream shows what it depends on. Downstream shows what breaks if it does.',
      dependencies: ['start.start_here'],
      shortcuts: 'A Upstream · D Downstream · W Both directions · S All connected',
      try_it:
        'Select this node and press S. The share nodes stay dim because they are on an Island of their own.',
    },
    {
      name: 'explore.focus',
      description:
        'Clears away everything except the highlighted entities and lays them out again on their own. The rest of the graph comes back when you exit.',
      dependencies: ['explore.search', 'explore.trace_modes'],
      shortcuts: 'F to enter or exit Focus',
      try_it: 'Select this node, press A to trace Upstream, then F. Press F again to come back.',
    },
    {
      name: 'explore.detail_card',
      description:
        "You're reading one. It shows an entity's description, dependencies and any extra JSON properties you give it. Click a dependency to jump to it.",
      dependencies: ['explore.trace_modes'],
      try_it:
        'Drag the card by its header and double-click the header to send it home. Pin it to keep it on one entity while you hover others.',
    },
    {
      name: 'customise.colour_rules',
      description:
        'Colours nodes by matching text in their full name. Add as many rules as you like and reuse colours freely. If several rules match, the highest one in the list wins.',
      dependencies: ['start.start_here'],
      where: 'Top bar → Settings',
      try_it: 'Add a rule matching "me", then move it to the top and watch it take over.',
    },
    {
      name: 'customise.edit_entities',
      description:
        'Change the graph without touching JSON. Right-click a node to edit or delete it, or right-click empty canvas to add a new one. The pencil on this card works too.',
      dependencies: ['start.start_here'],
      try_it:
        'Edit your_data.json and give it a description. Save, and it stops being Undocumented.',
      good_to_know:
        'Renaming an entity updates everything that depends on it. The dependency picker leaves out anything that would make a cycle.',
    },
    {
      name: 'customise.delete_me',
      description:
        'This node is here for you to practise on. Right-click it and choose Delete entity. deps will tell you how many entities depend on it, then tidy up their references.',
      dependencies: ['customise.edit_entities'],
      good_to_know: 'You can get it back. See start_over.',
    },
    {
      name: 'customise.edit_data',
      description:
        'The whole document as JSON, for bulk changes or pasting in your own. Mistakes are flagged as you type, and nothing changes on the canvas until you press Apply.',
      dependencies: ['customise.colour_rules'],
      where: 'Top bar → Edit data',
      try_it: 'Add a "mood" property to any entity and Apply. It appears on the card.',
    },
    {
      name: 'customise.start_over',
      description:
        'Your changes are saved in this browser as Local edits and survive a reload. Reset to original appears at the bottom left once you have some, and puts everything back.',
      dependencies: ['customise.edit_data', 'customise.delete_me'],
      try_it: 'Delete delete_me, then reset to bring it back.',
      clear_everything:
        'Settings → Clear browser data wipes the Local edits for every deps document, plus your theme choice.',
    },
    {
      name: 'share.download_json',
      description:
        'Saves the whole document as a JSON file, with your text and formatting exactly as you applied them. Good for backups and version control.',
      dependencies: [],
      where: 'Top bar → File → Download JSON',
      good_to_know:
        'You always get the whole document, even in Focus. Your Local edits stay in the browser too.',
    },
    {
      name: 'share.download_html_viewer',
      description:
        'Saves a copy of this viewer with your document already inside. Send it to a colleague and they can open it with a double-click, edit the graph and pass it on again.',
      dependencies: [],
      where: 'Top bar → File → Download as HTML viewer',
      good_to_know:
        'Your document becomes the original in that copy, so Reset to original brings back what you sent.',
    },
    {
      name: 'share.open_file',
      description:
        'Shows the document from a JSON file or from an HTML viewer someone sent you. It is kept as Local edits, so it survives a reload and Reset to original brings this tour back.',
      dependencies: ['share.download_json', 'share.download_html_viewer'],
      where: 'Top bar → File → Open…, or drop a file anywhere on the window',
      try_it: 'Download JSON, delete a node, then open the file you saved to get it back.',
      good_to_know:
        'If you already have Local edits, deps asks before replacing them. A file with mistakes opens in the editor so you can fix it.',
    },
    {
      name: 'share.export_png',
      description:
        'Saves the graph as a PNG at 1x, 2x or 4x, with a transparent background if you want one. Focus and highlights are included, so you can export just the part you want to talk about.',
      dependencies: [],
      where: 'Top bar → File → Export PNG…',
    },
    {
      name: 'share.offline_viewer',
      description:
        'deps is one HTML file. It needs no server and makes no network calls, so it works on a plane. Your pipeline can inject its own JSON into a release copy of deps.html, and whoever opens it sees your graph instead of this one.',
      dependencies: ['share.download_html_viewer', 'share.export_png'],
      docs: 'https://github.com/JustinFrizzell/deps',
    },
  ],
  settings: {
    colourRules: [
      { colour: 'blue', match: 'start.', enabled: true },
      { colour: 'teal', match: 'explore.', enabled: true },
      { colour: 'purple', match: 'customise.', enabled: true },
      { colour: 'gold', match: 'share.', enabled: true },
    ],
  },
}

/** Shown when nothing was injected and there are no Local edits. */
export const DEFAULT_DOCUMENT_TEXT = JSON.stringify(DEFAULT_DOCUMENT, null, 2)
