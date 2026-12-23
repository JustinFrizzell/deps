import { describe, expect, it } from 'vitest'
import { comparedDetails, compare, loadDocument, structureOnly } from './index'

type Entry = { dependencies?: string[]; [key: string]: unknown }
type Entries = Record<string, Entry>

/** Looks up details in the Comparison of two versions, each given by its documented entities. */
function comparing(before: Entries, after: Entries) {
  const load = (entries: Entries) =>
    loadDocument(
      JSON.stringify({
        entities: Object.entries(entries).map(([name, entry]) => ({
          name,
          dependencies: [],
          ...entry,
        })),
      }),
    )
  const comparison = compare(load(before), load(after))
  const filtered = structureOnly(comparison)
  return (name: string, { structural = false } = {}) =>
    comparedDetails(comparison, structural ? filtered : comparison, name, [])
}

describe('comparedDetails', () => {
  it('gives an altered description and altered properties both values, before unchanged ones', () => {
    const details = comparing(
      { 'stg.a': { description: 'Old', kept: 1, owner: { team: 'x', site: 'y' }, gone: null } },
      { 'stg.a': { description: 'New', kept: 1, owner: { team: 'z', site: 'y' }, fresh: [2] } },
    )

    expect(details('stg.a')).toMatchObject({
      name: 'stg.a',
      namespace: 'stg',
      displayName: 'a',
      description: { before: 'Old', after: 'New' },
      properties: [
        ['owner.team', { before: 'x', after: 'z' }],
        ['fresh', { after: [2] }],
        ['gone', { before: null }],
        ['kept', { value: 1 }],
        ['owner.site', { value: 'y' }],
      ],
    })
  })

  it('gives the values of an entity in only one version without comparing them', () => {
    const entry = { description: 'Kept', owner: 'Ann' }
    const details = comparing({ gone: entry }, { fresh: entry })

    const values = { description: { value: 'Kept' }, properties: [['owner', { value: 'Ann' }]] }
    expect(details('gone')).toMatchObject({ ...values, mark: 'removed', changeCount: 1 })
    expect(details('fresh')).toMatchObject({ ...values, mark: 'added', changeCount: 1 })
  })

  it('says when an entity becomes documented or undocumented, with what its entry gained or lost', () => {
    const entry = { description: 'Text', owner: 'Ann' }
    const user = { dependencies: ['listed', 'unlisted', 'never'] }
    const details = comparing({ user, unlisted: entry }, { user, listed: entry })

    expect(details('listed')).toMatchObject({
      mark: 'altered',
      changeCount: 1,
      documented: { before: false, after: true },
      description: { after: 'Text' },
      properties: [['owner', { after: 'Ann' }]],
    })
    expect(details('unlisted')).toMatchObject({
      mark: 'altered',
      changeCount: 1,
      documented: { before: true, after: false },
      description: { before: 'Text' },
      properties: [['owner', { before: 'Ann' }]],
    })
    expect(details('never')).toMatchObject({
      changeCount: 0,
      documented: { value: false },
      properties: [],
    })
    expect(details('never')).not.toHaveProperty('mark')
    expect(details('user')).toMatchObject({ documented: { value: true } })
  })

  it('lists Dependencies of both versions, the changed ones first and marked', () => {
    const details = comparing(
      { kept: {}, old: {}, hub: { dependencies: ['kept', 'old'] }, was: { dependencies: ['hub'] } },
      {
        kept: {},
        old: {},
        fresh: {},
        hub: { dependencies: ['kept', 'fresh'] },
        still: { dependencies: ['kept'] },
        now: { dependencies: ['hub', 'old'] },
      },
    )

    expect(details('hub')).toMatchObject({
      dependsOn: [
        { name: 'fresh', mark: 'added' },
        { name: 'old', mark: 'removed' },
        { name: 'kept' },
      ],
      usedBy: [
        { name: 'now', mark: 'added' },
        { name: 'was', mark: 'removed' },
      ],
    })
    expect(details('kept')).toMatchObject({
      dependsOn: [],
      usedBy: [{ name: 'still', mark: 'added' }, { name: 'hub' }],
    })
  })

  it('counts what an entity affects, and lists the changed entities it is Downstream of', () => {
    const before = {
      top: {},
      described: { dependencies: ['top'] },
      mid: { dependencies: ['described'] },
      changed: { dependencies: ['mid'] },
      end: { dependencies: ['changed'] },
      other: {},
    }
    const details = comparing(before, {
      ...before,
      top: { owner: 'Ann' },
      described: { ...before.described, description: 'New' },
      changed: { ...before.changed, owner: 'Ann' },
    })

    expect(details('top')).toMatchObject({ affects: 2, downstreamOf: [] })
    // A new description affects nothing, so it is no reason for `mid` to be Affected.
    expect(details('described')).toMatchObject({ affects: 0 })
    expect(details('mid')).toMatchObject({
      affected: true,
      downstreamOf: [{ name: 'top', mark: 'altered' }],
    })
    expect(details('mid')).not.toHaveProperty('mark')
    // Not only the nearest: `top` could matter to it too.
    expect(details('end')).toMatchObject({
      affected: true,
      downstreamOf: [
        { name: 'top', mark: 'altered' },
        { name: 'changed', mark: 'altered' },
      ],
    })
    expect(details('other')).toMatchObject({ affected: false, affects: 0, downstreamOf: [] })
  })

  it('leaves what a filter hides out of what it affects, but not out of the values', () => {
    const user = { dependencies: ['s'] }
    const details = comparing(
      {
        up: {},
        s: {},
        x: { ...user, description: 'Old' },
        owned: {},
        z: { dependencies: ['owned'] },
      },
      {
        up: {},
        s: { dependencies: ['up'] },
        x: { ...user, description: 'New' },
        owned: { owner: 'Ann' },
        z: { dependencies: ['owned'] },
      },
    )

    expect(details('s')).toMatchObject({ affects: 0 })
    expect(details('s', { structural: true })).toMatchObject({ affects: 1 })
    expect(details('x', { structural: true })).toMatchObject({
      mark: 'altered',
      affected: true,
      description: { before: 'Old', after: 'New' },
      downstreamOf: [{ name: 's', mark: 'altered' }],
    })
    expect(details('owned')).toMatchObject({ affects: 1 })
    expect(details('owned', { structural: true })).toMatchObject({
      affects: 0,
      properties: [['owner', { after: 'Ann' }]],
    })
    expect(details('z')).toMatchObject({ downstreamOf: [{ name: 'owned', mark: 'altered' }] })
    expect(details('z', { structural: true })).toMatchObject({ affected: false, downstreamOf: [] })
  })

  it('follows each version on its own, so removals count but no path mixes the two', () => {
    // In neither version is `end` Downstream of `start`: one Dependency went as the other came.
    const details = comparing(
      {
        start: {},
        middle: { dependencies: ['start'] },
        end: {},
        lost: { dependencies: ['middle'] },
      },
      {
        start: { owner: 'Ann' },
        middle: {},
        lost: { dependencies: ['middle'] },
        end: { dependencies: ['middle'] },
        last: { dependencies: ['end'] },
      },
    )

    expect(details('lost')).toMatchObject({
      downstreamOf: [
        { name: 'start', mark: 'altered' },
        { name: 'middle', mark: 'altered' },
      ],
    })
    expect(details('end')).toMatchObject({ downstreamOf: [{ name: 'middle', mark: 'altered' }] })
    expect(details('start')).toMatchObject({ affects: 1 })
  })

  it('follows a reversed Dependency both ways', () => {
    const details = comparing(
      { a: {}, b: { dependencies: ['a'] } },
      { a: { dependencies: ['b'] }, b: {} },
    )

    expect(details('a')).toMatchObject({
      dependsOn: [{ name: 'b', mark: 'added' }],
      usedBy: [{ name: 'b', mark: 'removed' }],
      downstreamOf: [{ name: 'b', mark: 'altered' }],
    })
  })

  it('gives a Likely renamed entity both names, and one card', () => {
    const details = comparing(
      { a: {}, old: { dependencies: ['a'], owner: 'Ann' }, b: { dependencies: ['old'] } },
      { a: {}, new: { dependencies: ['a'], owner: 'Bo' }, b: { dependencies: ['new'] } },
    )

    expect(details('new')).toMatchObject({
      mark: 'altered',
      renamedFrom: 'old',
      changeCount: 2,
      affects: 1,
      properties: [['owner', { before: 'Ann', after: 'Bo' }]],
      dependsOn: [{ name: 'a' }],
      usedBy: [{ name: 'b' }],
    })
    expect(details('b')).toMatchObject({ affected: true, dependsOn: [{ name: 'new' }] })
    expect(details('b')).not.toHaveProperty('renamedFrom')
    expect(details('old')).toBeNull()
  })

  it('is null for a name that neither version has', () => {
    expect(comparing({ a: {} }, { b: {} })('nope')).toBeNull()
  })
})
