import { useGraphController } from '@/graph'
import { useAppStore } from '@/store'

/** Returns a function that selects an entity and centres the graph on it. */
export function useFocusEntity(): (name: string) => void {
  const select = useAppStore((s) => s.select)
  const graph = useGraphController()
  return (name) => {
    select(name)
    graph.centre(name)
  }
}
