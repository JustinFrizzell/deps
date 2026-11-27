import {
  applyEdits,
  findNodeAtLocation,
  modify,
  parseTree,
  type FormattingOptions,
} from 'jsonc-parser'
import { DEFAULT_FILE_EXTENSIONS } from './displayName'
import type { Diagnostic, Json } from './types'

export const PALETTE_COLOURS = ['bronze', 'silver', 'gold', 'blue', 'purple', 'teal'] as const
export type PaletteColour = (typeof PALETTE_COLOURS)[number]

export interface ColourRule {
  colour: PaletteColour
  match: string
  enabled: boolean
}

export const NODE_SIZES = ['small', 'medium', 'large'] as const
export type NodeSize = (typeof NODE_SIZES)[number]

/** The settings the viewer understands. */
export interface KnownSettings {
  colourRules: readonly ColourRule[]
  nodeSize: NodeSize
  fileExtensions: readonly string[]
}

/** Effective Settings: the known settings plus any unknown keys, kept as they were. */
export type Settings = KnownSettings & { [key: string]: Json | KnownSettings[keyof KnownSettings] }

export interface SettingsWarning {
  /** Location of the bad value within the `settings` object. */
  path: (string | number)[]
  message: string
}

export interface ResolvedSettings {
  settings: Settings
  warnings: SettingsWarning[]
}

export const DEFAULT_SETTINGS: Settings = {
  colourRules: PALETTE_COLOURS.map((colour, i) =>
    i < 3 ? { colour, match: colour, enabled: true } : { colour, match: '', enabled: false },
  ),
  nodeSize: 'medium',
  fileExtensions: DEFAULT_FILE_EXTENSIONS,
}

type Validator<K extends keyof KnownSettings> = {
  isValid(value: unknown): value is KnownSettings[K]
  expected: string
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const VALIDATORS: { [K in keyof KnownSettings]: Validator<K> } = {
  colourRules: {
    isValid: (value): value is ColourRule[] =>
      Array.isArray(value) &&
      value.length === PALETTE_COLOURS.length &&
      value.every(
        (rule) =>
          isObject(rule) &&
          PALETTE_COLOURS.includes(rule.colour as PaletteColour) &&
          typeof rule.match === 'string' &&
          typeof rule.enabled === 'boolean',
      ) &&
      new Set(value.map((rule: ColourRule) => rule.colour)).size === PALETTE_COLOURS.length,
    expected: `a list of ${PALETTE_COLOURS.length} { colour, match, enabled } rules, one per colour (${PALETTE_COLOURS.join(', ')})`,
  },
  nodeSize: {
    isValid: (value): value is NodeSize => NODE_SIZES.includes(value as NodeSize),
    expected: NODE_SIZES.map((size) => `"${size}"`)
      .join(', ')
      .replace(/, ([^,]*)$/, ' or $1'),
  },
  fileExtensions: {
    isValid: (value): value is string[] =>
      Array.isArray(value) &&
      value.every((extension) => typeof extension === 'string' && /^\.[^.]+$/.test(extension)),
    expected: 'a list of extensions such as ".csv"',
  },
}

const KNOWN_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof KnownSettings)[]

/**
 * Merges the document's `settings` overrides onto the defaults. Single values override
 * individually and lists replace wholesale; bad values fall back to the default with a
 * Warning; unknown keys are kept.
 */
export function resolveSettings(raw: unknown): ResolvedSettings {
  if (raw === undefined) return { settings: { ...DEFAULT_SETTINGS }, warnings: [] }
  if (!isObject(raw)) {
    return {
      settings: { ...DEFAULT_SETTINGS },
      warnings: [{ path: [], message: 'Settings must be an object; using the defaults' }],
    }
  }
  const settings: Record<string, unknown> = { ...raw }
  const warnings: SettingsWarning[] = []
  for (const key of KNOWN_KEYS) {
    if (!(key in raw)) {
      settings[key] = DEFAULT_SETTINGS[key]
    } else if (!VALIDATORS[key].isValid(raw[key])) {
      settings[key] = DEFAULT_SETTINGS[key]
      warnings.push({
        path: [key],
        message: `Settings: ${key} must be ${VALIDATORS[key].expected}; using the default`,
      })
    }
  }
  return { settings: settings as Settings, warnings }
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((item, i) => deepEqual(item, b[i]))
  }
  if (isObject(a) && isObject(b)) {
    const keys = Object.keys(a)
    return keys.length === Object.keys(b).length && keys.every((key) => deepEqual(a[key], b[key]))
  }
  return false
}

/** The value to store under `key` in the document's `settings`, or undefined if it is a default. */
function override(key: string, value: unknown): Json | undefined {
  const isDefault =
    (KNOWN_KEYS as string[]).includes(key) &&
    deepEqual(value, DEFAULT_SETTINGS[key as keyof KnownSettings])
  return isDefault ? undefined : (value as Json)
}

/** The overrides-only `settings` object for effective Settings: what differs from the defaults. */
export function settingsOverrides(settings: Settings): { [key: string]: Json } {
  const overrides: { [key: string]: Json } = {}
  for (const [key, value] of Object.entries(settings)) {
    const stored = override(key, value)
    if (stored !== undefined) overrides[key] = stored
  }
  return overrides
}

/** Matches the text's existing indentation, so edits look as if the user had typed them. */
function formattingOf(text: string): FormattingOptions {
  const indent = /^([ \t]+)\S/m.exec(text)?.[1]
  if (indent?.startsWith('\t')) return { insertSpaces: false, tabSize: 1, eol: '\n' }
  return { insertSpaces: true, tabSize: indent?.length ?? 2, eol: '\n' }
}

/**
 * Writes changed Settings into the document text as overrides only, via jsonc-parser edits
 * that leave the rest of the text as written. A value equal to its default is removed, and
 * so is a `settings` object left empty.
 */
export function patchSettingsText(text: string, changes: Partial<Settings>): string {
  const formattingOptions = formattingOf(text)
  const edit = (path: (string | number)[], value: unknown) => {
    text = applyEdits(text, modify(text, path, value, { formattingOptions }))
  }
  const settingsNode = () => findNodeAtLocation(parseTree(text)!, ['settings'])
  if (settingsNode() && settingsNode()!.type !== 'object') edit(['settings'], {})
  for (const [key, value] of Object.entries(changes)) {
    const stored = override(key, value)
    if (stored === undefined && !settingsNode()) continue
    edit(['settings', key], stored)
  }
  if (settingsNode()?.children?.length === 0) edit(['settings'], undefined)
  return text
}

/** Settings Warnings as diagnostics on the offending values in the document text. */
export function settingsDiagnostics(text: string, warnings: SettingsWarning[]): Diagnostic[] {
  const tree = parseTree(text)
  return warnings.map(({ path, message }) => {
    const node = tree && findNodeAtLocation(tree, ['settings', ...path])
    return {
      severity: 'warning',
      message,
      range: node ? { offset: node.offset, length: node.length } : { offset: 0, length: 0 },
    }
  })
}
