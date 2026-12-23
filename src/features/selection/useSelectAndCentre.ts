import { useGraphController } from '@/graph'
import { useAppStore } from '@/store'

/**
 * Returns a function that selects an entity and centres the graph on it, expanding the group it is
 * in, and exiting Focus if it is hidden.
 */
export function useSelectAndCentre(): (name: string) => void {
  const select = useAppStore((s) => s.select)
  const expandGroupOf = useAppStore((s) => s.expandGroupOf)
  const exitFocus = useAppStore((s) => s.exitFocus)
  const graph = useGraphController()
  return (name) => {
    // First, because expanding a group in Focus brings its entities into Focus.
    expandGroupOf(name)
    const { focusedIds } = useAppStore.getState()
    if (focusedIds !== null && !focusedIds.includes(name)) exitFocus()
    select(name)
    graph.centre(name)
  }
}
