import { describe, expect, it } from 'vitest'
import { escapeDocumentText, unescapeDocumentText } from './documentText'

describe('escapeDocumentText', () => {
  it('escapes every < as \\u003c, leaving everything else alone', () => {
    expect(escapeDocumentText(String.raw`{"a":"</script> <!-- $& \n > \\u003c"}`)).toBe(
      String.raw`{"a":"\u003c/script> \u003c!-- $& \n > \\u003c"}`,
    )
  })
})

describe('unescapeDocumentText', () => {
  it('shows \\u003c escapes as <, in either case', () => {
    expect(unescapeDocumentText(String.raw`{"a":"\u003cb>\u003C\u003c"}`)).toBe('{"a":"<b><<"}')
  })

  it('leaves an escaped backslash followed by u003c alone', () => {
    const text = String.raw`{"path":"C:\\u003cdir","deeper":"\\\\u003c"}`
    expect(unescapeDocumentText(text)).toBe(text)
  })

  it.each([
    ['markup', '{"a":"</script><script><!-- $& $1"}'],
    ['an escaped backslash before u003c', String.raw`{"a":"C:\\u003cdir"}`],
    ['an escaped backslash before <', String.raw`{"a":"C:\\<dir>\\\\<<"}`],
  ])('restores escaped text exactly: %s', (_, text) => {
    expect(unescapeDocumentText(escapeDocumentText(text))).toBe(text)
  })

  it("keeps the meaning of the text's own \\u003c escapes", () => {
    const text = String.raw`{"a":"\u003cb> \\\u003c"}`
    const restored = unescapeDocumentText(escapeDocumentText(text))
    expect(JSON.parse(restored)).toEqual({ a: '<b> \\<' })
  })
})
