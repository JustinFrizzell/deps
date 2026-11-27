import { getNodeValue, parseTree, printParseErrorCode, type ParseError } from 'jsonc-parser'
import { hasErrors } from './hasErrors'
import { resolveSettings, settingsDiagnostics } from './settings'
import type { Diagnostic, Document, Graph, LoadResult } from './types'
import { validateDocument } from './validateDocument'

const EMPTY_GRAPH: Graph = { entities: [], dependencies: [] }

/** Diagnostics beyond this many are counted rather than listed, to keep the editor usable. */
export const MAX_DIAGNOSTICS = 100

export function loadDocument(text: string): LoadResult {
  const { document, graph, settings, diagnostics } = check(text)
  // Errors go first so that capping never hides the fact that Apply is blocked.
  const ordered = [
    ...diagnostics.filter((d) => d.severity === 'error'),
    ...diagnostics.filter((d) => d.severity !== 'error'),
  ]
  return {
    document,
    graph,
    settings,
    diagnostics: ordered.slice(0, MAX_DIAGNOSTICS),
    omittedDiagnostics: Math.max(0, ordered.length - MAX_DIAGNOSTICS),
  }
}

function check(text: string): Omit<LoadResult, 'omittedDiagnostics'> {
  const errors: ParseError[] = []
  const root = parseTree(text, errors, {
    disallowComments: true,
    allowTrailingComma: false,
    allowEmptyContent: false,
  })
  if (errors.length > 0 || !root) {
    return {
      document: null,
      graph: EMPTY_GRAPH,
      settings: resolveSettings(undefined).settings,
      diagnostics: firstPerOffset(errors).map(syntaxDiagnostic),
    }
  }
  const diagnostics = validateDocument(root)
  if (hasErrors(diagnostics)) {
    return {
      document: null,
      graph: EMPTY_GRAPH,
      settings: resolveSettings(undefined).settings,
      diagnostics,
    }
  }
  const document = getNodeValue(root) as Document
  const { settings, warnings } = resolveSettings(document.settings)
  return {
    document,
    graph: buildGraph(document),
    settings,
    diagnostics: [...diagnostics, ...settingsDiagnostics(text, warnings)],
  }
}

const SYNTAX_MESSAGES: Partial<Record<string, string>> = {
  InvalidSymbol: 'Unexpected character',
  InvalidNumberFormat: 'Invalid number',
  PropertyNameExpected: 'Expected a property name in double quotes',
  ValueExpected: 'Expected a value',
  ColonExpected: 'Expected a colon',
  CommaExpected: 'Expected a comma',
  CloseBraceExpected: 'Expected a closing brace',
  CloseBracketExpected: 'Expected a closing bracket',
  EndOfFileExpected: 'Expected the end of the document',
  InvalidCommentToken: 'Comments are not allowed in JSON',
  UnexpectedEndOfComment: 'Comments are not allowed in JSON',
  UnexpectedEndOfString: 'Unterminated string',
  UnexpectedEndOfNumber: 'Incomplete number',
  InvalidUnicode: 'Invalid unicode escape',
  InvalidEscapeCharacter: 'Invalid escape character',
  InvalidCharacter: 'Invalid character in string',
}

/** The parser reports follow-on errors at the same position; keep only the first. */
function firstPerOffset(errors: ParseError[]): ParseError[] {
  return errors.filter((error, i) => i === 0 || errors[i - 1]!.offset !== error.offset)
}

function syntaxDiagnostic({ error, offset, length }: ParseError): Diagnostic {
  const code = printParseErrorCode(error)
  return {
    severity: 'error',
    message: `JSON syntax: ${SYNTAX_MESSAGES[code] ?? code}`,
    range: { offset, length },
  }
}

function buildGraph(document: Document): Graph {
  return {
    entities: document.entities.map(({ name, description }) =>
      description === undefined ? { name } : { name, description },
    ),
    dependencies: document.entities.flatMap((entity) =>
      entity.dependencies.map((upstream) => ({ upstream, downstream: entity.name })),
    ),
  }
}
