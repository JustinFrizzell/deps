import { useState, type ReactNode } from 'react'
import { createGraphContextValue, GraphContext } from './controller'

export function GraphProvider({ children }: { children: ReactNode }) {
  const [value] = useState(createGraphContextValue)
  return <GraphContext.Provider value={value}>{children}</GraphContext.Provider>
}
