import { findNodeAtLocation, type Node } from 'jsonc-parser'
import type { Diagnostic, TextRange } from './types'

/**
 * The Document rules, checked over the jsonc-parser tree of syntactically valid JSON so that
 * each diagnostic carries the text range of the offending value. A missing property is
 * reported at the opening brace of the object that lacks it. Extra properties are allowed.
 */
export function validateDocument(root: Node): Diagnostic[] {
  const diagnostics: Diagnostic[] = []
  const report = (range: TextRange, message: string) =>
    diagnostics.push({ severity: 'error', message, range })

  if (root.type !== 'object') {
    report(rangeOf(root), 'The document must be a JSON object')
    return diagnostics
  }
  const entities = findNodeAtLocation(root, ['entities'])
  if (!entities) {
    report(openingBrace(root), 'The document needs an "entities" array')
    return diagnostics
  }
  if (entities.type !== 'array') {
    report(rangeOf(entities), '"entities" must be an array')
    return diagnostics
  }

  const seenNames = new Set<string>()
  for (const entity of entities.children ?? []) {
    if (entity.type !== 'object') {
      report(rangeOf(entity), 'An entity must be an object')
      continue
    }
    const name = findNodeAtLocation(entity, ['name'])
    if (!name) report(openingBrace(entity), 'An entity needs a "name"')
    else {
      const problem = nameProblem(name)
      if (problem) report(rangeOf(name), problem)
      else if (seenNames.has(name.value as string)) {
        report(rangeOf(name), `Duplicate entity name ${JSON.stringify(name.value)}`)
      } else seenNames.add(name.value as string)
    }

    const dependencies = findNodeAtLocation(entity, ['dependencies'])
    if (!dependencies) {
      const which =
        name?.type === 'string' ? `The entity ${JSON.stringify(name.value)}` : 'An entity'
      report(openingBrace(entity), `${which} needs a "dependencies" array`)
    } else if (dependencies.type !== 'array') {
      report(rangeOf(dependencies), '"dependencies" must be an array')
    } else {
      for (const dependency of dependencies.children ?? []) {
        if (dependency.type !== 'string') {
          report(rangeOf(dependency), 'A dependency must be a string')
        }
      }
    }

    const description = findNodeAtLocation(entity, ['description'])
    if (description && description.type !== 'string') {
      report(rangeOf(description), '"description" must be a string')
    }
  }
  return diagnostics.sort((a, b) => a.range.offset - b.range.offset)
}

function nameProblem(name: Node): string | undefined {
  if (name.type !== 'string') return 'An entity name must be a string'
  const value = name.value as string
  if (value === '') return 'An entity name must not be empty'
  if (value.trim() !== value) {
    return `The entity name ${JSON.stringify(value)} has leading or trailing whitespace`
  }
  return undefined
}

function rangeOf(node: Node): TextRange {
  return { offset: node.offset, length: node.length }
}

function openingBrace(object: Node): TextRange {
  return { offset: object.offset, length: 1 }
}
