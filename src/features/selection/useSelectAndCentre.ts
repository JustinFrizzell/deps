import { useGraphController } from '@/graph'
import { useAppStore } from '@/store'

/** Returns a function that selects an entity and centres the graph on it, exiting Focus if hidden. */
export function useSelectAndCentre(): (name: string) => void {
  const select = useAppStore((s) => s.select)
  const exitFocus = useAppStore((s) => s.exitFocus)
  const graph = useGraphController()
  return (name) => {
    const { focusedIds } = useAppStore.getState()
    if (focusedIds !== null && !focusedIds.includes(name)) exitFocus()
    select(name)
    graph.centre(name)
  }
}
