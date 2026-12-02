import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FILE_EXTENSIONS,
  DEFAULT_SETTINGS,
  nextPaletteColour,
  PALETTE_COLOURS,
  patchSettingsText,
  resolveSettings,
  settingsOverrides,
  type ColourRule,
} from './index'

describe('resolveSettings', () => {
  it('uses the defaults when the document has no settings', () => {
    expect(resolveSettings(undefined)).toEqual({
      settings: {
        colourRules: [],
        fileExtensions: DEFAULT_FILE_EXTENSIONS,
      },
      warnings: [],
    })
  })

  it('overrides single values individually, keeping the other defaults', () => {
    const { settings, warnings } = resolveSettings({ fileExtensions: ['.dat'] })

    expect(warnings).toEqual([])
    expect(settings).toEqual({ ...DEFAULT_SETTINGS, fileExtensions: ['.dat'] })
  })

  it('replaces lists wholesale, allowing any number of colour rules and repeated colours', () => {
    const rules: ColourRule[] = [
      { colour: 'teal', match: 'mart', enabled: true },
      { colour: 'teal', match: 'report', enabled: true },
    ]

    const { settings, warnings } = resolveSettings({
      fileExtensions: ['.dat'],
      colourRules: rules,
    })

    expect(warnings).toEqual([])
    expect(settings.fileExtensions).toEqual(['.dat'])
    expect(settings.colourRules).toEqual(rules)
  })

  it('accepts an empty colourRules list', () => {
    const { settings, warnings } = resolveSettings({ colourRules: [] })

    expect(warnings).toEqual([])
    expect(settings.colourRules).toEqual([])
  })

  it('keeps unknown keys (including legacy nodeSize) without warnings', () => {
    const { settings, warnings } = resolveSettings({
      nodeSize: 'large',
      layoutEngine: 'elk',
      extra: { a: 1 },
    })

    expect(warnings).toEqual([])
    expect(settings).toEqual({
      ...DEFAULT_SETTINGS,
      nodeSize: 'large',
      layoutEngine: 'elk',
      extra: { a: 1 },
    })
  })

  it.each([
    ['fileExtensions', '.dat'],
    ['fileExtensions', ['.dat', 3]],
    ['fileExtensions', ['dat']],
    ['colourRules', {}],
    ['colourRules', [{ colour: 'pink', match: '', enabled: false }]],
    ['colourRules', [{ colour: 'teal', match: 1, enabled: false }]],
    ['colourRules', [{ colour: 'teal', match: '', enabled: 'no' }]],
    ['colourRules', [{ colour: 'teal', match: 'mart' }]],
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
      fileExtensions: ['.dat'],
      colourRules: [],
      layoutEngine: 'elk',
    }

    expect(settingsOverrides(settings)).toEqual({
      fileExtensions: ['.dat'],
      layoutEngine: 'elk',
    })
  })

  it('writes a changed list in full', () => {
    const colourRules: ColourRule[] = [{ colour: 'teal', match: 'mart', enabled: true }]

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

    expect(patchSettingsText(text, { fileExtensions: ['.dat'] })).toBe(`${ENTITIES},
    "settings": {
        "fileExtensions": [
            ".dat"
        ]
    }
}`)
  })

  it('replaces an existing override, leaving other keys and their formatting alone', () => {
    const text = `${ENTITIES},
    "settings": { "theme": "x",   "fileExtensions": [".old"], "colourRules": "bad" }
}`

    expect(patchSettingsText(text, { fileExtensions: ['.dat'] })).toBe(`${ENTITIES},
    "settings": { "theme": "x",   "fileExtensions": [
            ".dat"
        ], "colourRules": "bad" }
}`)
  })

  it('removes a value set back to its default', () => {
    const text = `${ENTITIES},
    "settings": { "theme": "x", "fileExtensions": [".dat"] }
}`

    expect(
      JSON.parse(patchSettingsText(text, { fileExtensions: DEFAULT_FILE_EXTENSIONS })),
    ).toEqual({
      entities: [{ name: 'a', dependencies: [] }],
      settings: { theme: 'x' },
    })
  })

  it('removes the settings object once it holds no overrides', () => {
    const text = `${ENTITIES},
    "settings": { "fileExtensions": [".dat"] }
}`

    expect(patchSettingsText(text, { fileExtensions: DEFAULT_FILE_EXTENSIONS })).toBe(
      `${ENTITIES}\n}`,
    )
  })

  it('replaces a settings value that is not an object', () => {
    const text = `${ENTITIES},
    "settings": "large"
}`

    expect(JSON.parse(patchSettingsText(text, { fileExtensions: ['.dat'] }))).toEqual({
      entities: [{ name: 'a', dependencies: [] }],
      settings: { fileExtensions: ['.dat'] },
    })
  })

  it('writes a changed list in full', () => {
    const text = `${ENTITIES}\n}`

    expect(JSON.parse(patchSettingsText(text, { fileExtensions: ['.dat'] })).settings).toEqual({
      fileExtensions: ['.dat'],
    })
  })
})

describe('nextPaletteColour', () => {
  const rule = (colour: ColourRule['colour']): ColourRule => ({
    colour,
    match: '',
    enabled: true,
  })

  it('picks the first unused palette colour in palette order', () => {
    expect(nextPaletteColour([])).toBe('bronze')
    expect(nextPaletteColour([rule('bronze'), rule('gold')])).toBe('silver')
  })

  it('cycles from the least-used colour once every palette colour is in use', () => {
    const allSix = PALETTE_COLOURS.map(rule)
    expect(nextPaletteColour(allSix)).toBe('bronze')
    expect(nextPaletteColour([...allSix, rule('bronze')])).toBe('silver')
  })
})
