// PROTOTYPE: small pieces shared by the variants.
/* eslint-disable react-refresh/only-export-components */
import { displayName } from '@/domain'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store'
import type { Change, Mark } from './compare'
import { SYMBOLS } from './viewStore'

const MARK_CLASSES: Record<Mark, string> = {
  added:
    'bg-[color-mix(in_srgb,var(--comparison-added)_18%,transparent)] text-(--comparison-added)',
  removed:
    'bg-[color-mix(in_srgb,var(--comparison-removed)_18%,transparent)] text-(--comparison-removed)',
  altered:
    'bg-[color-mix(in_srgb,var(--comparison-altered)_18%,transparent)] text-(--comparison-altered)',
}

export function MarkBadge({ mark, className }: { mark: Mark; className?: string }) {
  return (
    <span
      role="img"
      aria-label={mark}
      className={cn(
        'inline-flex size-4.5 shrink-0 items-center justify-center rounded font-mono text-xs font-bold',
        MARK_CLASSES[mark],
        className,
      )}
    >
      {SYMBOLS[mark]}
    </span>
  )
}

export function useDisplayName() {
  const fileExtensions = useAppStore((s) => s.settings.fileExtensions)
  return (name: string) => displayName(name, fileExtensions)
}

export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

const show = (value: unknown) =>
  value === undefined ? 'none' : typeof value === 'string' ? value : JSON.stringify(value)

/** One Change in a few words. */
export function ChangeLine({ change }: { change: Change }) {
  const name = useDisplayName()
  switch (change.type) {
    case 'entity':
      return <>Entity {change.mark}</>
    case 'dependency':
      return (
        <span title={change.upstream}>
          {change.mark === 'added' ? 'Now depends on' : 'No longer depends on'}{' '}
          <b className="font-medium text-foreground">{name(change.upstream).displayName}</b>
        </span>
      )
    case 'renamed':
      return (
        <span title={change.from}>
          Likely renamed from{' '}
          <b className="font-medium text-foreground">{name(change.from).displayName}</b>
        </span>
      )
    case 'description':
      return <>Description altered</>
    case 'documented':
      return <>{change.documented ? 'Now documented' : 'No longer documented'}</>
    case 'properties':
      return (
        <>
          {change.properties.map(({ key, before, after }) => (
            <span key={key} className="block break-words">
              {key}: <s>{show(before)}</s> →{' '}
              <b className="font-medium text-foreground">{show(after)}</b>
            </span>
          ))}
        </>
      )
  }
}

export const changeMark = (change: Change): Mark =>
  change.type === 'entity' || change.type === 'dependency' ? change.mark : 'altered'
