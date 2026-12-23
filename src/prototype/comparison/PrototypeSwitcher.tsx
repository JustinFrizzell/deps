// PROTOTYPE: the floating bar that switches variant and data set. Not part of the design.
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect } from 'react'
import { cn } from '@/lib/utils'
import type { DataSet } from './data'
import { VARIANTS, type VariantKey } from './variants'

const KEYS = Object.keys(VARIANTS) as VariantKey[]

export function PrototypeSwitcher({
  variant,
  dataSet,
  onChange,
}: {
  variant: VariantKey
  dataSet: DataSet
  onChange: (next: { variant?: VariantKey; dataSet?: DataSet }) => void
}) {
  const step = (by: number) =>
    onChange({ variant: KEYS[(KEYS.indexOf(variant) + by + KEYS.length) % KEYS.length]! })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { target } = event
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      ) {
        return
      }
      if (event.key === 'ArrowLeft') step(-1)
      if (event.key === 'ArrowRight') step(1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const button = 'rounded-full p-1.5 hover:bg-white/20'
  return (
    <div
      role="group"
      aria-label="Prototype switcher"
      className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full bg-fuchsia-800 p-1 text-xs font-medium whitespace-nowrap text-white shadow-2xl"
    >
      <button
        type="button"
        aria-label="Previous variant"
        className={button}
        onClick={() => step(-1)}
      >
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <span className="w-36 text-center">
        {variant} ({VARIANTS[variant]})
      </span>
      <button type="button" aria-label="Next variant" className={button} onClick={() => step(1)}>
        <ChevronRight className="size-4" aria-hidden />
      </button>
      {(['tiny', 'small', 'large'] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={dataSet === option}
          onClick={() => onChange({ dataSet: option })}
          className={cn(
            'rounded-full px-3 py-1.5 hover:bg-white/20',
            dataSet === option && 'bg-white text-fuchsia-900 hover:bg-white',
          )}
        >
          {{ tiny: 'Small graph', small: 'Small PR', large: 'Large PR' }[option]}
        </button>
      ))}
    </div>
  )
}
