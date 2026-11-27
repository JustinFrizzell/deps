import { useRef } from 'react'
import { useCytoscape } from './useCytoscape'

export function GraphCanvas() {
  const container = useRef<HTMLDivElement>(null)
  useCytoscape(container)
  return (
    <div
      ref={container}
      className="absolute inset-0 h-full w-full [background-image:radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:22px_22px]"
    />
  )
}
