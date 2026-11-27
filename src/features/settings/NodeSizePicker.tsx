import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { NODE_SIZES, type NodeSize } from '@/domain'
import { useAppStore } from '@/store'

const LABELS: Record<NodeSize, string> = { small: 'Small', medium: 'Medium', large: 'Large' }

export function NodeSizePicker({ 'aria-labelledby': labelledBy }: { 'aria-labelledby': string }) {
  const nodeSize = useAppStore((s) => s.settings.nodeSize)
  const updateSettings = useAppStore((s) => s.updateSettings)
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      aria-labelledby={labelledBy}
      value={nodeSize}
      onValueChange={(value) => {
        if (value) updateSettings({ nodeSize: value as NodeSize })
      }}
    >
      {NODE_SIZES.map((size) => (
        <ToggleGroupItem key={size} value={size}>
          {LABELS[size]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
