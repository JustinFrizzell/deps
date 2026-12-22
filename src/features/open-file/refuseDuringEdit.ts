import { useAppStore } from '@/store'

/**
 * Whether the user has something open that a new Document could discard: an entity edit or any
 * dialog. Several dialogs keep their open state to themselves, so this looks for them on the page.
 */
const blocksOpening = () =>
  useAppStore.getState().cardEdit !== null ||
  document.querySelector(
    '[data-slot="dialog-content"][data-state="open"], [data-slot="alert-dialog-content"][data-state="open"]',
  ) !== null

/** Whether opening a file is refused for now, to keep unsaved work. If so, a message says why. */
export function refuseDuringEdit(): boolean {
  if (!blocksOpening()) return false
  useAppStore.getState().setOpenMessage('Finish or cancel your edit first.')
  return true
}
