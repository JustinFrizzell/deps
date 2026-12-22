import { isDialogOpen } from '@/lib/overlays'
import { useAppStore } from '@/store'

/** Whether the user has something open that a new Document could discard. */
const blocksOpening = () => useAppStore.getState().cardEdit !== null || isDialogOpen()

/** Whether opening a file is refused for now, to keep unsaved work. If so, a message says why. */
export function refuseDuringEdit(): boolean {
  if (!blocksOpening()) return false
  useAppStore.getState().setOpenMessage('Finish or cancel your edit first.')
  return true
}
