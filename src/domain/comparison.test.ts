import { describe, expect, it } from 'vitest'
import {
  affectedGroups,
  compare,
  condensedGraph,
  groupDetails,
  loadDocument,
  structureOnly,
  trace,
  type Comparison,
  type Graph,
} from './index'

type Entities = Record<string, string[]>

const text = (entities: Entities, extra: object = {}) =>
  JSON.stringify({
    ...extra,
    entities: Object.entries(entities).map(([name, dependencies]) => ({ name, dependencies })),
  })

const compareTexts = (before: string, after: string) =>
  compare(loadDocument(before), loadDocument(after))
const compareEntities = (before: Entities, after: Entities) =>
  compareTexts(text(before), text(after))
/** Compares versions of one entity, `a`, with these properties. */
const compareProperties = (before: object, after: object) => {
  const version = (extra: object) =>
    JSON.stringify({ entities: [{ name: 'a', dependencies: [], ...extra }] })
  return compareTexts(version(before), version(after))
}

/** Each entity as "name", with its mark or "muted". */
const entitiesOf = (graph: Graph) =>
  Object.fromEntries(
    graph.entities.map((e) => [e.name, e.mark ?? (e.muted ? 'muted' : 'unmarked')]),
  )
const dependencies = (graph: Graph) =>
  Object.fromEntries(
    graph.dependencies.map((d) => [`${d.upstream}->${d.downstream}`, d.mark ?? 'unmarked']),
  )

describe('compare', () => {
  it('reports an added entity and its Dependencies as separate Changes of that entity', () => {
    const comparison = compareEntities({ a: [], b: [] }, { a: [], b: [], c: ['a', 'b'] })

    expect(comparison.changed).toEqual([
      {
        name: 'c',
        mark: 'added',
        changes: [
          { type: 'entity', mark: 'added' },
          { type: 'dependency', mark: 'added', upstream: 'a' },
          { type: 'dependency', mark: 'added', upstream: 'b' },
        ],
      },
    ])
    expect(comparison.changeCount).toBe(3)
  })

  it('reports a removed entity and its Dependencies', () => {
    const comparison = compareEntities({ a: [], c: ['a'] }, { a: [] })

    expect(comparison.changed).toEqual([
      {
        name: 'c',
        mark: 'removed',
        changes: [
          { type: 'entity', mark: 'removed' },
          { type: 'dependency', mark: 'removed', upstream: 'a' },
        ],
      },
    ])
    expect(comparison.changeCount).toBe(2)
  })

  it('gives a changed Dependency to its downstream end, which is altered', () => {
    const comparison = compareEntities({ a: [], b: [], c: ['a'] }, { a: [], b: [], c: ['b'] })

    expect(comparison.changed).toEqual([
      {
        name: 'c',
        mark: 'altered',
        changes: [
          { type: 'dependency', mark: 'added', upstream: 'b' },
          { type: 'dependency', mark: 'removed', upstream: 'a' },
        ],
      },
    ])
  })

  it('reports a reversed Dependency as one removed and one added', () => {
    const comparison = compareEntities({ a: [], b: ['a'] }, { a: ['b'], b: [] })

    expect(comparison.changed).toEqual([
      {
        name: 'a',
        mark: 'altered',
        changes: [{ type: 'dependency', mark: 'added', upstream: 'b' }],
      },
      {
        name: 'b',
        mark: 'altered',
        changes: [{ type: 'dependency', mark: 'removed', upstream: 'a' }],
      },
    ])
  })

  it('ignores formatting, ordering, repeated dependencies and Settings', () => {
    const before = text({ a: [], b: [], c: ['a', 'b'] })
    const after = JSON.stringify(
      {
        entities: [
          { dependencies: ['b', 'a', 'a'], name: 'c' },
          { dependencies: [], name: 'b' },
          { dependencies: [], name: 'a' },
        ],
        settings: { colourRules: [{ colour: 'teal', match: 'a', enabled: true }] },
      },
      null,
      4,
    )

    expect(compareTexts(before, after)).toMatchObject({ changed: [], changeCount: 0 })
  })

  it('counts an Undocumented entity as added or removed with the Dependencies that name it', () => {
    const comparison = compareEntities({ a: ['old'] }, { a: ['new'] })

    expect(comparison.changed.map((c) => [c.name, c.mark])).toEqual([
      ['a', 'altered'],
      ['new', 'added'],
      ['old', 'removed'],
    ])
    expect(comparison.changeCount).toBe(4)
  })

  it('does not remove an entity that is still named as a dependency', () => {
    const comparison = compareEntities({ a: [], b: ['a'] }, { b: ['a'] })

    expect(comparison.changed).toEqual([
      { name: 'a', mark: 'altered', changes: [{ type: 'documented', documented: false }] },
    ])
  })

  it('reports an altered description as one Change', () => {
    const changes = (before: object, after: object) => compareProperties(before, after).changed

    expect(changes({ description: 'Old' }, { description: 'New' })).toEqual([
      {
        name: 'a',
        mark: 'altered',
        changes: [{ type: 'description', before: 'Old', after: 'New' }],
      },
    ])
    expect(changes({}, { description: 'New' })[0]!.changes).toEqual([
      { type: 'description', after: 'New' },
    ])
    expect(changes({ description: 'Old' }, {})[0]!.changes).toEqual([
      { type: 'description', before: 'Old' },
    ])
  })

  it('reports all other altered properties of an entity together as one Change', () => {
    const comparison = compareProperties(
      { description: 'Old', owner: 'Ann', tier: 1, meta: { sla: '1h', team: 'x' }, gone: null },
      { description: 'New', owner: 'Bob', tier: 1, meta: { sla: '2h', team: 'x' }, extra: [] },
    )

    expect(comparison.changed[0]!.changes).toEqual([
      { type: 'description', before: 'Old', after: 'New' },
      {
        type: 'properties',
        properties: [
          { key: 'owner', before: 'Ann', after: 'Bob' },
          { key: 'meta.sla', before: '1h', after: '2h' },
          { key: 'extra', after: [] },
          { key: 'gone', before: null },
        ],
      },
    ])
    expect(comparison.changeCount).toBe(2)
  })

  it('ignores the order of properties, but not of a list', () => {
    const changed = (before: object, after: object) => compareProperties(before, after).changed

    expect(changed({ x: 1, y: [{ a: 1, b: 2 }] }, { y: [{ b: 2, a: 1 }], x: 1 })).toEqual([])
    expect(changed({ y: [1, 2] }, { y: [2, 1] })).toHaveLength(1)
  })

  it('reports becoming documented or undocumented as one Change, whatever the entry says', () => {
    const undocumented = text({ b: ['a'] })
    const entry = JSON.stringify({
      entities: [
        { name: 'b', dependencies: ['a'] },
        { name: 'a', dependencies: [], description: 'New', owner: 'Ann' },
      ],
    })
    const change = (documented: boolean) => [
      { name: 'a', mark: 'altered', changes: [{ type: 'documented', documented }] },
    ]

    expect(compareTexts(undocumented, entry).changed).toEqual(change(true))
    expect(compareTexts(entry, undocumented).changed).toEqual(change(false))
  })

  it('does not report the description or properties of an added or removed entity', () => {
    const one = JSON.stringify({
      entities: [{ name: 'a', dependencies: [], description: 'A', owner: 'Ann' }],
    })

    expect(compareTexts(text({}), one).changeCount).toBe(1)
    expect(compareTexts(one, text({})).changeCount).toBe(1)
  })
})

/** The groups as [causes, members]. */
const groups = (comparison: Comparison) =>
  affectedGroups(comparison).map(({ causes, members }) => [causes, members])

describe('likely renames', () => {
  const renamed = (name: string, from: string) => ({
    name,
    mark: 'altered',
    changes: [{ type: 'renamed', from }],
  })

  it('are one Change of an entity with the same dependencies and dependents as a removed one', () => {
    const comparison = compareEntities(
      { a: [], b: [], old: ['a', 'b'], c: ['old', 'a'], end: ['c'] },
      { a: [], b: [], new: ['b', 'a'], c: ['a', 'new'], end: ['c'] },
    )

    // `c` only updated the name, so it has no Change.
    expect(comparison.changed).toEqual([renamed('new', 'old')])
    expect(comparison.changeCount).toBe(1)
    expect(comparison.affected.size).toBe(0)
    expect(entitiesOf(condensedGraph(comparison))).toEqual({ new: 'altered' })
    expect(dependencies(comparison.graph)).toMatchObject({ 'new->c': 'unmarked' })
  })

  const changesOf = ({ changed }: Comparison) =>
    Object.fromEntries(
      changed.map(({ name, mark, changes }) => [
        name,
        [mark, ...changes.map((c) => (c.type === 'renamed' ? `from ${c.from}` : c.type))].join(),
      ]),
    )
  /** The new names in a Comparison, each with the old one. */
  const renames = ({ changed }: Comparison) =>
    changed.flatMap(({ name, changes }) =>
      changes.flatMap((c) => (c.type === 'renamed' ? [`${c.from}=>${name}`] : [])),
    )

  it('match an entity that has only dependencies or only dependents', () => {
    expect(
      renames(
        compareEntities({ top: [], a: ['top'], end: ['a'] }, { up: [], a: ['up'], stop: ['a'] }),
      ),
    ).toEqual(['top=>up', 'end=>stop'])
  })

  it('are found for several entities at once', () => {
    const comparison = compareEntities(
      { a: [], b: [], old1: ['a'], old2: ['a', 'b'], z: ['old1', 'old2'] },
      { a: [], b: [], new1: ['a'], new2: ['a', 'b'], z: ['new1', 'new2'] },
    )

    expect(renames(comparison)).toEqual(['old1=>new1', 'old2=>new2'])
    expect(comparison.changeCount).toBe(2)
    expect(comparison.affected.size).toBe(0)
  })

  it('are never found for linked entities that change names together', () => {
    // Each one's dependencies or dependents have other names, so they aren't exactly the same.
    expect(
      changesOf(compareEntities({ x: [], a: ['x'], b: ['a'] }, { x: [], c: ['x'], d: ['c'] })),
    ).toEqual({
      c: 'added,entity,dependency',
      d: 'added,entity,dependency',
      a: 'removed,entity,dependency',
      b: 'removed,entity,dependency',
    })
  })

  it('are never found for entities with no links', () => {
    expect(changesOf(compareEntities({ a: [], old: [] }, { a: [], new: [] }))).toEqual({
      new: 'added,entity',
      old: 'removed,entity',
    })
  })

  it('are never found when more than one entity could match', () => {
    const one = { a: [], p: ['a'] }
    const two = { a: [], q: ['a'], r: ['a'] }
    expect(renames(compareEntities(one, two))).toEqual([])
    expect(renames(compareEntities(two, one))).toEqual([])
    expect(renames(compareEntities({ ...two }, { a: [], s: ['a'], t: ['a'] }))).toEqual([])
  })

  it('are not found for an entity that also gained or lost a Dependency', () => {
    const base = { a: [], b: [], end: [] }
    const one = { ...base, old: ['a'], end: ['old'] }
    const two = { ...base, new: ['a', 'b'], end: ['new'] }
    expect(changesOf(compareEntities(one, two))).toEqual({
      new: 'added,entity,dependency,dependency',
      end: 'altered,dependency,dependency',
      old: 'removed,entity,dependency',
    })
    expect(renames(compareEntities(two, one))).toEqual([])
  })

  it('are not found for an entity that gained or lost a dependent', () => {
    const base = { a: [], c: [] }
    const one = { ...base, old: ['a'], b: ['old'] }
    const two = { ...base, new: ['a'], b: ['new'], c: ['new'] }
    expect(renames(compareEntities(one, two))).toEqual([])
    expect(renames(compareEntities(two, one))).toEqual([])
  })

  it('are only found between documented entities', () => {
    expect(renames(compareEntities({ a: ['old'] }, { new: [], a: ['new'] }))).toEqual([])
    expect(renames(compareEntities({ old: [], a: ['old'] }, { a: ['new'] }))).toEqual([])
    // Still named as a dependency, so it isn't removed.
    expect(
      renames(
        compareEntities({ old: [], a: ['old'], b: ['old'] }, { new: [], a: ['new'], b: ['old'] }),
      ),
    ).toEqual([])
  })

  it('leave the other Changes of dependents', () => {
    const comparison = compareEntities(
      { a: [], up: [], old: ['a'], c: ['old'] },
      { a: [], up: [], new: ['a'], c: ['new', 'up'] },
    )
    expect(changesOf(comparison)).toEqual({ new: 'altered,from old', c: 'altered,dependency' })
  })

  const entries = (name: string, extra: object) =>
    JSON.stringify({
      entities: [
        { name, dependencies: [], ...extra },
        { name: 'b', dependencies: [name] },
        { name: 'c', dependencies: ['b'] },
      ],
    })

  it('come with the altered description and properties, which still make others Affected', () => {
    const comparison = compareTexts(
      entries('old', { description: 'Old', owner: 'Ann', kept: 1 }),
      entries('new', { description: 'New', owner: 'Bo', kept: 1 }),
    )
    expect(comparison.changed).toEqual([
      {
        name: 'new',
        mark: 'altered',
        changes: [
          { type: 'renamed', from: 'old' },
          { type: 'description', before: 'Old', after: 'New' },
          { type: 'properties', properties: [{ key: 'owner', before: 'Ann', after: 'Bo' }] },
        ],
      },
    ])
    expect([...comparison.affected.keys()]).toEqual(['b', 'c'])
  })

  it('are only the cause of a group when the entity has another Change that affects others', () => {
    // `a` gains a Dependency, and the renamed entity is on the way from it to `end`.
    const version = (name: string, a: string[], extra: object = {}) =>
      JSON.stringify({
        entities: [
          { name: 'up', dependencies: [] },
          { name: 'a', dependencies: a },
          { name, dependencies: ['a'], ...extra },
          { name: 'end', dependencies: [name] },
        ],
      })
    const causes = (extra: object) => {
      const comparison = compareTexts(version('old', []), version('new', ['up'], extra))
      expect(renames(comparison)).toEqual(['old=>new'])
      return affectedGroups(comparison).map(({ id }) => groupDetails(comparison, id)?.causes)
    }

    expect(causes({})).toEqual([[{ name: 'a', mark: 'altered' }]])
    expect(causes({ description: 'New' })).toEqual([[{ name: 'a', mark: 'altered' }]])
    expect(causes({ owner: 'Ann' })).toEqual([[{ name: 'new', mark: 'altered' }]])
  })

  it('stay with Structure only, and make nothing Affected', () => {
    const shown = structureOnly(
      compareTexts(entries('old', { owner: 'Ann' }), entries('new', { owner: 'Bo' })),
    )
    expect(shown.changed).toEqual([renamed('new', 'old')])
    expect(shown.affected.size).toBe(0)
  })
})

describe('Affected entities', () => {
  const affected = (before: Entities, after: Entities) =>
    [...compareEntities(before, after).affected.keys()].sort()

  it('are everything Downstream of an added or removed Dependency, but not its upstream end', () => {
    expect(
      affected(
        { up: [], a: [], b: ['a'], c: ['b'], other: ['up'] },
        { up: [], a: ['up'], b: ['a'], c: ['b'], other: ['up'] },
      ),
    ).toEqual(['b', 'c'])
    expect(
      affected({ up: [], a: ['up'], b: ['a'], c: ['b'] }, { up: [], a: [], b: ['a'], c: ['b'] }),
    ).toEqual(['b', 'c'])
  })

  it('are what is Downstream of an added or removed entity, past the entities it changes', () => {
    // `b` loses or gains a Dependency on `x`, so it is changed, and only `c` is Affected.
    expect(affected({ x: [], b: ['x'], c: ['b'] }, { b: [], c: ['b'] })).toEqual(['c'])
    expect(affected({ b: [], c: ['b'] }, { x: [], b: ['x'], c: ['b'] })).toEqual(['c'])
  })

  it('never have a Change of their own', () => {
    expect(
      affected({ a: [], b: ['a'], c: ['b'], x: [] }, { a: ['x'], b: ['a'], c: ['b', 'x'], x: [] }),
    ).toEqual(['b'])
  })

  it('include Undocumented entities and tolerate the cycle of a reversed Dependency', () => {
    expect(
      affected({ a: [], b: ['a'], c: ['b'], d: ['a'] }, { a: ['b'], b: [], c: ['b'], d: ['a'] }),
    ).toEqual(['c', 'd'])
  })
})

/** Compares two versions with the same Dependencies, and these other properties of the entities. */
const compareEntries = (
  entities: Entities,
  before: Record<string, object>,
  after: Record<string, object>,
) => {
  const version = (extra: Record<string, object>) =>
    JSON.stringify({
      entities: Object.entries(entities).map(([name, dependencies]) => ({
        name,
        dependencies,
        ...extra[name],
      })),
    })
  return compareTexts(version(before), version(after))
}

describe('what Changes to an entry affect', () => {
  const chain = { a: [], b: ['a'], c: ['b'] }

  it('is everything Downstream of altered properties', () => {
    const comparison = compareEntries(chain, {}, { a: { owner: 'Ann' } })
    expect(groups(comparison)).toEqual([[['a'], ['b', 'c']]])
  })

  it('is nothing for an altered description', () => {
    const comparison = compareEntries(chain, {}, { a: { description: 'New' } })
    expect(comparison.changeCount).toBe(1)
    expect(comparison.affected.size).toBe(0)
  })

  it('is nothing for an entity that becomes documented or undocumented', () => {
    const undocumented = text({ b: ['a'], c: ['b'] })
    for (const [before, after] of [
      [undocumented, text(chain)],
      [text(chain), undocumented],
    ] as const) {
      const comparison = compareTexts(before, after)
      expect(comparison.changeCount).toBe(1)
      expect(comparison.affected.size).toBe(0)
    }
  })

  it('reaches past an entity whose own Change affects nothing, which is not a cause', () => {
    const comparison = compareEntries(
      { a: [], b: ['a'], c: ['b'], other: ['b'], d: ['c'] },
      {},
      { a: { owner: 'Ann' }, c: { description: 'New' } },
    )
    expect(groups(comparison)).toEqual([[['a'], ['b', 'other', 'd']]])
  })
})

describe('structureOnly', () => {
  const entities = { up: [], a: [], b: ['a'], c: ['b'], d: ['c'] }
  const everything = compareTexts(
    text(entities),
    JSON.stringify({
      entities: [
        { name: 'up', dependencies: [] },
        { name: 'a', dependencies: [], owner: 'Ann', description: 'New' },
        { name: 'b', dependencies: ['a', 'up'], owner: 'Bob', description: 'New' },
        { name: 'd', dependencies: ['c'] },
        { name: 'c', dependencies: ['b'], description: 'New' },
      ],
    }),
  )

  it('leaves out Changes to descriptions, properties and documentation, and what they affect', () => {
    const comparison = structureOnly(everything)

    expect(everything.changeCount).toBe(6)
    expect(comparison.changeCount).toBe(1)
    expect(comparison.changed).toEqual([
      {
        name: 'b',
        mark: 'altered',
        changes: [{ type: 'dependency', mark: 'added', upstream: 'up' }],
      },
    ])
    expect(groups(comparison)).toEqual([[['b'], ['d', 'c']]])
    expect(entitiesOf(condensedGraph(comparison))).toEqual({
      up: 'muted',
      b: 'altered',
      ' Affected by ["b"]': 'unmarked',
    })
  })

  it('leaves out an entity becoming documented or undocumented', () => {
    const before = text({ b: ['a'], c: [] })
    const comparison = compareTexts(before, text({ a: [], b: ['a', 'c'] }))

    expect(comparison.changed.map((c) => c.name)).toEqual(['a', 'b', 'c'])
    expect(structureOnly(comparison).changed.map((c) => c.name)).toEqual(['b'])
  })

  it('keeps every added and removed entity and Dependency', () => {
    const comparison = compareEntities({ a: [], b: ['a'] }, { a: [], c: ['a'], d: ['a'] })

    expect(structureOnly(comparison)).toEqual(comparison)
  })
})

describe('affectedGroups', () => {
  it('groups by the changed entities that reach them without passing through another', () => {
    const before = {
      up: [],
      a: [],
      b: ['a'],
      onlyA: ['a'],
      onlyB: ['b'],
      both: ['a', 'b'],
      afterBoth: ['both'],
    }
    const comparison = compareEntities(before, { ...before, a: ['up'], b: ['a', 'up'] })

    // `a` reaches `onlyB` too, but only through `b`.
    expect(groups(comparison)).toEqual([
      [['a'], ['onlyA']],
      [['b'], ['onlyB']],
      [
        ['a', 'b'],
        ['both', 'afterBoth'],
      ],
    ])
  })

  it('has ids that no entity can have, and that depend only on the causes', () => {
    const id = (members: string[]) => {
      const before = { up: [], a: [], ...Object.fromEntries(members.map((m) => [m, ['a']])) }
      return affectedGroups(compareEntities(before, { ...before, a: ['up'] }))[0]!.id
    }
    expect(id(['b'])).toBe(id(['b', 'c']))
    // An entity's name can't start with whitespace.
    expect(id(['b'])).toMatch(/^\s/)
  })

  it('leaves out an Affected entity that a changed Dependency starts from, which is always drawn', () => {
    const before = { up: [], a: [], b: ['a'], c: ['a'], d: [] }
    const comparison = compareEntities(before, { ...before, a: ['up'], d: ['b'] })

    expect([...comparison.affected.keys()]).toEqual(['b', 'c'])
    expect(groups(comparison)).toEqual([[['a'], ['c']]])
  })

  it('ends at the cycle of a reversed Dependency', () => {
    const comparison = compareEntities(
      { a: [], b: ['a'], c: ['b'], d: ['a'] },
      { a: ['b'], b: [], c: ['b'], d: ['a'] },
    )
    expect(groups(comparison)).toEqual([
      [['b'], ['c']],
      [['a'], ['d']],
    ])
  })
})

describe('condensedGraph', () => {
  it('draws changed entities and both ends of changed Dependencies, and nothing else', () => {
    const comparison = compareEntities(
      { a: [], b: [], c: ['a'], gone: ['a'], other: ['a'] },
      { a: [], b: [], c: ['a', 'b'], other: ['a'], fresh: [] },
    )
    const graph = condensedGraph(comparison)

    expect(entitiesOf(graph)).toEqual({
      a: 'muted',
      b: 'muted',
      c: 'altered',
      fresh: 'added',
      gone: 'removed',
    })
    expect(dependencies(graph)).toEqual({
      'a->c': 'unmarked',
      'b->c': 'added',
      'a->gone': 'removed',
    })
  })

  it('can be traced through the cycle that a reversed Dependency makes', () => {
    const graph = condensedGraph(compareEntities({ a: [], b: ['a'] }, { a: ['b'], b: [] }))

    expect(dependencies(graph)).toEqual({ 'b->a': 'added', 'a->b': 'removed' })
    for (const mode of ['upstream', 'downstream', 'both-directions', 'all-connected'] as const) {
      expect(trace(graph, 'a', mode).entities).toEqual(new Set(['a', 'b']))
      expect(trace(graph, 'a', mode).dependencies).toHaveLength(2)
    }
  })

  it('is empty when there are no Changes', () => {
    const graph = condensedGraph(compareEntities({ a: [], b: ['a'] }, { a: [], b: ['a'] }))

    expect(graph).toEqual({ entities: [], dependencies: [] })
  })
})

/** The condensed graph, with groups renamed "[members]" and only those causes' groups expanded. */
const condensed = (comparison: Comparison, ...expandedCauses: string[][]) => {
  const ids = affectedGroups(comparison)
    .filter((g) => expandedCauses.some((causes) => causes.join() === g.causes.join()))
    .map((g) => g.id)
  expect(ids).toHaveLength(expandedCauses.length)
  const graph = condensedGraph(comparison, new Set(ids))
  const names = new Map(
    graph.entities.map((e) => [e.name, e.group ? `[${e.group.members.join()}]` : e.name]),
  )
  return {
    entities: graph.entities.map((e) => names.get(e.name)),
    links: graph.dependencies
      .map((d) => `${names.get(d.upstream)}->${names.get(d.downstream)}${d.mark ? '!' : ''}`)
      .sort(),
  }
}

describe('condensedGraph with groups', () => {
  const before = {
    up: [],
    a: [],
    b: [],
    x: ['a'],
    y: ['x', 'a'],
    both: ['y', 'b'],
    end: ['both'],
  }
  const comparison = compareEntities(before, { ...before, a: ['up'], b: ['up'] })

  it('links each collapsed group from every changed entity that causes it', () => {
    expect(condensed(comparison)).toEqual({
      entities: ['up', 'a', 'b', '[x,y]', '[both,end]'],
      links: ['a->[both,end]', 'a->[x,y]', 'b->[both,end]', 'up->a!', 'up->b!'],
    })
  })

  it('replaces an expanded group with its entities and their Dependencies', () => {
    // `y` leads to an entity in the other group. `a->y` is implied by `a->x->y`.
    expect(condensed(comparison, ['a'])).toEqual({
      entities: ['up', 'a', 'b', 'x', 'y', '[both,end]'],
      links: [
        'a->[both,end]',
        'a->x',
        'b->[both,end]',
        'up->a!',
        'up->b!',
        'x->y',
        'y->[both,end]',
      ],
    })
    expect(condensed(comparison, ['a'], ['a', 'b'])).toEqual({
      entities: ['up', 'a', 'b', 'x', 'y', 'both', 'end'],
      links: ['a->x', 'b->both', 'both->end', 'up->a!', 'up->b!', 'x->y', 'y->both'],
    })
  })

  it('keeps the link from a cause even when it also leads there through another cause', () => {
    const chain = { up: [], a: [], b: ['a'], both: ['a', 'b'], onlyB: ['b'] }
    const { links } = condensed(compareEntities(chain, { ...chain, a: ['up'], b: ['a', 'up'] }))
    expect(links).toEqual(['a->[both]', 'a->b', 'b->[both]', 'b->[onlyB]', 'up->a!', 'up->b!'])
  })

  it('links a group to the changed entities that depend on it', () => {
    const chain = { up: [], a: [], x: ['a'], b: ['x', 'a'] }
    const changed = compareEntities(chain, { ...chain, a: ['up'], b: ['x', 'a', 'up'] })
    // `a->b` is implied by the path through the group.
    expect(condensed(changed).links).toEqual(['[x]->b', 'a->[x]', 'up->a!', 'up->b!'])
  })

  it('does not count paths through removed Dependencies, and always draws changed ones', () => {
    const removed = condensed(
      compareEntities({ a: [], b: ['a'], c: ['a', 'b'] }, { a: [], b: ['a'], c: ['a'], z: ['a'] }),
    )
    expect(removed.links).toEqual(['a->b', 'a->c', 'a->z!', 'b->c!'])

    const added = condensed(
      compareEntities({ a: [], b: ['a'], c: ['b'] }, { a: [], b: ['a'], c: ['a', 'b'], z: ['b'] }),
    )
    expect(added.links).toEqual(['a->b', 'a->c!', 'b->c', 'b->z!'])
  })

  it('does not mute an Affected entity that a changed Dependency starts from', () => {
    const chain = { up: [], a: [], b: ['a'], c: ['b'], d: [] }
    const changed = compareEntities(chain, { ...chain, a: ['up'], d: ['b'] })
    expect(entitiesOf(condensedGraph(changed))).toMatchObject({ up: 'muted', b: 'unmarked' })
    expect(condensed(changed).links).toEqual(['a->[c]', 'a->b', 'b->[c]', 'b->d!', 'up->a!'])
  })

  it('does not make a cycle of a group and an entity drawn from the middle of it', () => {
    const chain = { up: [], a: [], w: ['a'], x: ['w'], y: ['x'], d: [] }
    const changed = compareEntities(chain, { ...chain, a: ['up'], d: ['x'] })
    expect(condensed(changed).links).toEqual(['[w,y]->x', 'a->[w,y]', 'up->a!', 'x->d!'])
    expect(condensed(changed, ['a']).links).toEqual(['a->w', 'up->a!', 'w->x', 'x->d!', 'x->y'])
  })

  it('does not take a way into and out of a group for a path', () => {
    // `x` leads to `y` and `z` leads to `c`, but `x` doesn't lead to `c` that way.
    const chain = { up: [], a: [], b: [], x: ['a'], y: ['x', 'b'], z: ['a', 'b'], c: ['x', 'z'] }
    const changed = compareEntities(chain, {
      ...chain,
      a: ['up'],
      b: ['up'],
      c: ['x', 'z', 'up'],
    })
    const { links } = condensed(changed, ['a'])
    expect(links).toEqual(expect.arrayContaining(['x->[y,z]', '[y,z]->c', 'x->c']))
  })

  it('links a group from an altered entity on the way to it, but not from one that is not', () => {
    const chain = { a: [], b: ['a'], other: [], c: ['b', 'other'] }
    const changed = compareEntries(
      chain,
      {},
      { a: { owner: 'Ann' }, b: { description: 'New' }, other: { description: 'New' } },
    )
    expect(condensed(changed).links).toEqual(['a->[c]', 'a->b', 'b->[c]'])
    expect(condensed(changed, ['a']).links).toEqual(['a->b', 'b->c', 'other->c'])
  })

  it('condenses around the cycle of a reversed Dependency', () => {
    const changed = compareEntities(
      { a: [], b: ['a'], c: ['b'], d: ['a', 'c'] },
      { a: ['b'], b: [], c: ['b'], d: ['a', 'c'] },
    )
    expect(condensed(changed).links).toEqual(['a->[d]', 'a->b!', 'b->[c]', 'b->[d]', 'b->a!'])
    expect(condensed(changed, ['b'], ['a', 'b']).links).toEqual([
      'a->b!',
      'a->d',
      'b->a!',
      'b->c',
      'c->d',
    ])
  })
})

describe('groupDetails', () => {
  const detailsOf = (comparison: Comparison, ...members: string[]) => {
    const group = affectedGroups(comparison).find((g) => g.members.join() === members.join())!
    return groupDetails(comparison, group.id)
  }

  it('names the causes with their marks, and the final entities apart from those in between', () => {
    const before = { up: [], a: [], x: ['a'], report: ['x'], export: ['x'] }
    const comparison = compareEntities(before, { ...before, a: ['up'] })
    expect(detailsOf(comparison, 'x', 'report', 'export')).toEqual({
      causes: [{ name: 'a', mark: 'altered' }],
      final: ['report', 'export'],
      finalOutside: [],
      between: ['x'],
    })
  })

  it('does not count an entity as final when one outside the group depends on it', () => {
    // `x` leads to the other group, and `y` to a changed entity.
    const before = { up: [], a: [], b: [], x: ['a'], both: ['x', 'b'], y: ['b'], c: ['y'] }
    const comparison = compareEntities(before, {
      ...before,
      a: ['up'],
      b: ['up'],
      c: ['y', 'up'],
    })
    expect(detailsOf(comparison, 'x')).toMatchObject({
      final: [],
      finalOutside: [{ name: 'both' }],
      between: ['x'],
    })
    expect(detailsOf(comparison, 'y')).toMatchObject({
      final: [],
      finalOutside: [{ name: 'c', mark: 'altered' }],
      between: ['y'],
    })
    expect(detailsOf(comparison, 'both')).toEqual({
      causes: [
        { name: 'a', mark: 'altered' },
        { name: 'b', mark: 'altered' },
      ],
      final: ['both'],
      finalOutside: [],
      between: [],
    })
  })

  it('follows Downstream in either version to the final entities outside the group', () => {
    // `c` and `d` swap places, so together the versions have a cycle.
    const base = { up: [], x: ['a'], y: ['x'] }
    const comparison = compareEntities(
      { ...base, a: [], c: ['y'], d: ['c'], gone: ['d'] },
      { ...base, a: ['up'], c: ['d'], d: ['y'], fresh: ['c'] },
    )
    expect(detailsOf(comparison, 'x')).toMatchObject({
      final: [],
      finalOutside: [
        { name: 'fresh', mark: 'added' },
        { name: 'gone', mark: 'removed' },
      ],
    })
  })

  it('is null for anything that is not a group', () => {
    const comparison = compareEntities({ a: [], b: ['a'] }, { a: ['up'], b: ['a'] })
    expect(groupDetails(comparison, 'b')).toBeNull()
  })
})
