import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FILE_EXTENSIONS,
  DEFAULT_SETTINGS,
  patchSettingsText,
  resolveSettings,
  settingsOverrides,
  type ColourRule,
} from './index'

const DEFAULT_RULES: ColourRule[] = [
  { colour: 'bronze', match: 'bronze', enabled: true },
  { colour: 'silver', match: 'silver', enabled: true },
  { colour: 'gold', match: 'gold', enabled: true },
  { colour: 'blue', match: '', enabled: false },
  { colour: 'purple', match: '', enabled: false },
  { colour: 'teal', match: '', enabled: false },
]

describe('resolveSettings', () => {
  it('uses the defaults when the document has no settings', () => {
    expect(resolveSettings(undefined)).toEqual({
      settings: {
        colourRules: DEFAULT_RULES,
        nodeSize: 'medium',
        fileExtensions: DEFAULT_FILE_EXTENSIONS,
      },
      warnings: [],
    })
  })

  it('overrides single values individually, keeping the other defaults', () => {
    const { settings, warnings } = resolveSettings({ nodeSize: 'large' })

    expect(warnings).toEqual([])
    expect(settings).toEqual({ ...DEFAULT_SETTINGS, nodeSize: 'large' })
  })

  it('replaces lists wholesale', () => {
    const rules = [
      { colour: 'teal', match: 'mart', enabled: true },
      { colour: 'bronze', match: 'raw', enabled: true },
      { colour: 'silver', match: '', enabled: false },
      { colour: 'gold', match: '', enabled: false },
      { colour: 'blue', match: '', enabled: false },
      { colour: 'purple', match: '', enabled: false },
    ]

    const { settings, warnings } = resolveSettings({
      fileExtensions: ['.dat'],
      colourRules: rules,
    })

    expect(warnings).toEqual([])
    expect(settings.fileExtensions).toEqual(['.dat'])
    expect(settings.colourRules).toEqual(rules)
  })

  it('keeps unknown keys', () => {
    const { settings, warnings } = resolveSettings({ layoutEngine: 'elk', extra: { a: 1 } })

    expect(warnings).toEqual([])
    expect(settings).toEqual({ ...DEFAULT_SETTINGS, layoutEngine: 'elk', extra: { a: 1 } })
  })

  it.each([
    ['nodeSize', 'huge'],
    ['nodeSize', 2],
    ['fileExtensions', '.dat'],
    ['fileExtensions', ['.dat', 3]],
    ['fileExtensions', ['dat']],
    ['colourRules', {}],
    ['colourRules', DEFAULT_RULES.slice(0, 5)],
    [
      'colourRules',
      [...DEFAULT_RULES.slice(0, 5), { colour: 'bronze', match: '', enabled: false }],
    ],
    ['colourRules', [...DEFAULT_RULES.slice(0, 5), { colour: 'pink', match: '', enabled: false }]],
    ['colourRules', [...DEFAULT_RULES.slice(0, 5), { colour: 'teal', match: 1, enabled: false }]],
    ['colourRules', [...DEFAULT_RULES.slice(0, 5), { colour: 'teal', match: '', enabled: 'no' }]],
  ])('falls back to the default %s for the bad value %j, with a Warning', (key, value) => {
    const { settings, warnings } = resolveSettings({ [key]: value })

    expect(settings[key]).toEqual(DEFAULT_SETTINGS[key as keyof typeof DEFAULT_SETTINGS])
    expect(warnings).toEqual([{ path: [key], message: expect.stringContaining(key) }])
  })

  it('falls back to all the defaults when settings is not an object, with a Warning', () => {
    const { settings, warnings } = resolveSettings(['large'])

    expect(settings).toEqual(DEFAULT_SETTINGS)
    expect(warnings).toEqual([{ path: [], message: expect.stringContaining('object') }])
  })
})

describe('settingsOverrides', () => {
  it('is empty for the default Settings', () => {
    expect(settingsOverrides(DEFAULT_SETTINGS)).toEqual({})
  })

  it('holds only the values that differ from the defaults, plus unknown keys', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      nodeSize: 'small' as const,
      fileExtensions: ['.dat'],
      colourRules: DEFAULT_RULES.map((rule) => ({ ...rule })),
      layoutEngine: 'elk',
    }

    expect(settingsOverrides(settings)).toEqual({
      nodeSize: 'small',
      fileExtensions: ['.dat'],
      layoutEngine: 'elk',
    })
  })

  it('writes a changed list in full', () => {
    const colourRules: ColourRule[] = DEFAULT_RULES.map((rule) =>
      rule.colour === 'teal' ? { ...rule, match: 'mart', enabled: true } : rule,
    )

    expect(settingsOverrides({ ...DEFAULT_SETTINGS, colourRules })).toEqual({
      colourRules,
    })
  })
})

describe('patchSettingsText', () => {
  const ENTITIES = `{
    "entities": [
        { "name": "a", "dependencies": [] }
    ]`

  it('adds a settings object holding the override, keeping the rest of the text as written', () => {
    const text = `${ENTITIES}\n}`

    expect(patchSettingsText(text, { nodeSize: 'large' })).toBe(`${ENTITIES},
    "settings": {
        "nodeSize": "large"
    }
}`)
  })

  it('replaces an existing override, leaving other keys and their formatting alone', () => {
    const text = `${ENTITIES},
    "settings": { "theme": "x",   "nodeSize": "large", "fileExtensions": "bad" }
}`

    expect(patchSettingsText(text, { nodeSize: 'small' })).toBe(`${ENTITIES},
    "settings": { "theme": "x",   "nodeSize": "small", "fileExtensions": "bad" }
}`)
  })

  it('removes a value set back to its default', () => {
    const text = `${ENTITIES},
    "settings": { "theme": "x", "nodeSize": "large" }
}`

    expect(JSON.parse(patchSettingsText(text, { nodeSize: 'medium' }))).toEqual({
      entities: [{ name: 'a', dependencies: [] }],
      settings: { theme: 'x' },
    })
  })

  it('removes the settings object once it holds no overrides', () => {
    const text = `${ENTITIES},
    "settings": { "nodeSize": "large" }
}`

    expect(patchSettingsText(text, { nodeSize: 'medium' })).toBe(`${ENTITIES}\n}`)
  })

  it('replaces a settings value that is not an object', () => {
    const text = `${ENTITIES},
    "settings": "large"
}`

    expect(JSON.parse(patchSettingsText(text, { nodeSize: 'large' }))).toEqual({
      entities: [{ name: 'a', dependencies: [] }],
      settings: { nodeSize: 'large' },
    })
  })

  it('writes a changed list in full', () => {
    const text = `${ENTITIES}\n}`

    expect(JSON.parse(patchSettingsText(text, { fileExtensions: ['.dat'] })).settings).toEqual({
      fileExtensions: ['.dat'],
    })
  })
})
