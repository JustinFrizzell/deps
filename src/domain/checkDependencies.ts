import { findNodeAtLocation, type Node } from 'jsonc-parser'
import type { Diagnostic, Document, TextRange } from './types'

/**
 * Checks across entities, run once the Document passes validateDocument. `root` is the
 * Document's jsonc-parser tree, used to give each diagnostic the range of a dependency.
 */
export function checkDependencies(root: Node, document: Document): Diagnostic[] {
  return [
    ...cycles(root, document),
    ...repeatedDependencies(root, document),
    ...caseMismatches(root, document),
  ].sort((a, b) => a.range.offset - b.range.offset)
}

/** Paths with more entities than this are shortened in the message, keeping both ends. */
const MAX_PATH_NAMES = 12

interface Link {
  downstream: string
  /** Where the downstream entity lists the upstream one: [entity index, dependency index]. */
  at: [number, number]
}

/**
 * Reports one Validation error per back edge found by a depth-first walk along the flow of
 * dependencies, so every cycle is covered by at least one error. The walk is iterative so that
 * long chains can't overflow the call stack.
 */
function cycles(root: Node, document: Document): Diagnostic[] {
  const links = new Map<string, Link[]>()
  document.entities.forEach((entity, i) => {
    entity.dependencies.forEach((upstream, j) => {
      const link = { downstream: entity.name, at: [i, j] as [number, number] }
      const list = links.get(upstream)
      if (list) list.push(link)
      else links.set(upstream, [link])
    })
  })

  const diagnostics: Diagnostic[] = []
  const done = new Set<string>()
  const path: string[] = []
  const onPath = new Map<string, number>()
  for (const { name: start } of document.entities) {
    if (done.has(start)) continue
    const stack = [{ name: start, next: 0 }]
    path.push(start)
    onPath.set(start, 0)
    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!
      const link = links.get(frame.name)?.[frame.next++]
      if (!link) {
        stack.pop()
        path.pop()
        onPath.delete(frame.name)
        done.add(frame.name)
        continue
      }
      const index = onPath.get(link.downstream)
      if (index !== undefined) {
        diagnostics.push({
          severity: 'error',
          message: `Dependencies form a cycle: ${describePath([...path.slice(index), link.downstream])}`,
          range: dependencyRange(root, ...link.at),
        })
      } else if (!done.has(link.downstream)) {
        onPath.set(link.downstream, path.length)
        path.push(link.downstream)
        stack.push({ name: link.downstream, next: 0 })
      }
    }
  }
  return diagnostics
}

function describePath(names: string[]): string {
  if (names.length > MAX_PATH_NAMES) {
    const half = MAX_PATH_NAMES / 2
    names = [...names.slice(0, half), '…', ...names.slice(-half)]
  }
  return names.join(' → ')
}

/** Warns about an entity listing the same dependency more than once; the graph draws it once. */
function repeatedDependencies(root: Node, document: Document): Diagnostic[] {
  const diagnostics: Diagnostic[] = []
  document.entities.forEach((entity, i) => {
    const seen = new Set<string>()
    entity.dependencies.forEach((dependency, j) => {
      if (!seen.has(dependency)) {
        seen.add(dependency)
        return
      }
      diagnostics.push({
        severity: 'warning',
        message: `${JSON.stringify(entity.name)} already depends on ${JSON.stringify(dependency)}`,
        range: dependencyRange(root, i, j),
      })
    })
  })
  return diagnostics
}

/** Warns about dependencies that miss a documented name only by letter case: likely typos. */
function caseMismatches(root: Node, document: Document): Diagnostic[] {
  const documented = new Set(document.entities.map((entity) => entity.name))
  const byLowerCase = new Map<string, string>()
  for (const name of documented) {
    if (!byLowerCase.has(name.toLowerCase())) byLowerCase.set(name.toLowerCase(), name)
  }
  const diagnostics: Diagnostic[] = []
  document.entities.forEach((entity, i) => {
    entity.dependencies.forEach((dependency, j) => {
      if (documented.has(dependency)) return
      const match = byLowerCase.get(dependency.toLowerCase())
      if (match === undefined) return
      diagnostics.push({
        severity: 'warning',
        message: `${JSON.stringify(dependency)} is not a documented entity. Did you mean ${JSON.stringify(match)}?`,
        range: dependencyRange(root, i, j),
      })
    })
  })
  return diagnostics
}

function dependencyRange(root: Node, entity: number, dependency: number): TextRange {
  const node = findNodeAtLocation(root, ['entities', entity, 'dependencies', dependency])!
  return { offset: node.offset, length: node.length }
}
