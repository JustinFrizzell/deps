// The single place Cytoscape and its extensions are registered.
import cytoscape from 'cytoscape'
import dagre from 'cytoscape-dagre'

cytoscape.use(dagre)

export { cytoscape }
export type { Core, ElementDefinition, StylesheetJson } from 'cytoscape'
