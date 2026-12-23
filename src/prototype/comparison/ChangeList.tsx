// PROTOTYPE: variant C's side panel.
import { cn } from '@/lib/utils'
import type { ChangedEntity, Comparison } from './compare'
import { changeMark, ChangeLine, MarkBadge, plural, useDisplayName } from './ui'

const MAX_LINES = 4

function Row({
  entity,
  picked,
  most,
  onPick,
}: {
  entity: ChangedEntity
  picked: boolean
  most: number
  onPick: () => void
}) {
  const { displayName, namespace } = useDisplayName()(entity.name)
  const alsoChanged = entity.downstream.size - entity.affected.size
  const lines = picked ? entity.changes : entity.changes.slice(0, MAX_LINES)
  return (
    <li>
      <button
        type="button"
        aria-pressed={picked}
        onClick={onPick}
        className={cn(
          'w-full space-y-1.5 border-b px-4 py-3 text-left hover:bg-muted/60',
          picked && 'bg-muted',
        )}
      >
        <span className="flex items-start gap-2">
          <MarkBadge mark={entity.mark} className="mt-0.5" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11px] text-muted-foreground">{namespace}</span>
            <span className="block text-sm leading-tight font-semibold break-all">
              {displayName}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="block text-sm font-semibold tabular-nums">{entity.affected.size}</span>
            <span className="block text-[10px] text-muted-foreground">Affected</span>
          </span>
        </span>
        <span aria-hidden className="ml-6.5 block h-1 rounded-full bg-border">
          <span
            className="block h-full rounded-full bg-foreground/50"
            style={{ width: `${most === 0 ? 0 : (entity.affected.size / most) * 100}%` }}
          />
        </span>
        <span className="ml-6.5 block space-y-0.5 text-xs text-muted-foreground">
          {lines.map((change, i) => (
            <span key={i} className="flex gap-1.5">
              <MarkBadge mark={changeMark(change)} className="size-4 text-[10px]" />
              <span className="min-w-0 flex-1">
                <ChangeLine change={change} />
              </span>
            </span>
          ))}
          {lines.length < entity.changes.length && (
            <span className="block">and {entity.changes.length - lines.length} more</span>
          )}
          {alsoChanged > 0 && (
            <span className="block italic">
              Also upstream of {alsoChanged} other changed{' '}
              {alsoChanged === 1 ? 'entity' : 'entities'}
            </span>
          )}
        </span>
      </button>
    </li>
  )
}

export function ChangeList({
  comparison,
  picked,
  onPick,
}: {
  comparison: Comparison
  picked: string | null
  onPick: (name: string | null) => void
}) {
  const { changed, changeCount, affected } = comparison
  return (
    <nav
      aria-label="Changes"
      className="absolute inset-y-0 left-0 z-10 flex w-88 flex-col border-r bg-background"
    >
      <header className="space-y-1 border-b px-4 py-3">
        <h1 className="text-sm font-semibold">
          {plural(changeCount, 'Change')}, {affected.size} Affected
        </h1>
        <button
          type="button"
          disabled={picked === null}
          onClick={() => onPick(null)}
          className="text-xs text-muted-foreground underline underline-offset-2 disabled:no-underline"
        >
          {picked === null ? 'Pick an entity to see only its impact' : 'Back to the whole graph'}
        </button>
      </header>
      <ul className="min-h-0 flex-1 overflow-y-auto pb-20">
        {changed.map((entity) => (
          <Row
            key={entity.name}
            entity={entity}
            picked={picked === entity.name}
            most={changed[0]?.affected.size ?? 0}
            onPick={() => onPick(picked === entity.name ? null : entity.name)}
          />
        ))}
      </ul>
    </nav>
  )
}
