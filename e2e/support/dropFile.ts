import type { Locator, Page } from '@playwright/test'

export interface DroppedFile {
  name: string
  text: string
}

export type DragEventType = 'dragenter' | 'dragover' | 'dragleave' | 'drop'

/** What a drag carries: files from the file manager, or text from a page. */
type Payload = { files: DroppedFile[] } | { text: string }

interface DragOptions {
  /** For dragleave: the drag moved on to another element instead of leaving the window. */
  withinWindow?: boolean
}

/**
 * Dispatches one drag event on `target`, as the browser does while something is dragged over the
 * page, and returns whether the page prevented its default action.
 */
export function dispatchDrag(
  target: Locator,
  type: DragEventType,
  payload: Payload,
  { withinWindow = false }: DragOptions = {},
): Promise<boolean> {
  return target.evaluate(
    (element, { type, payload, withinWindow }) => {
      const dataTransfer = new DataTransfer()
      if ('text' in payload) dataTransfer.setData('text/plain', payload.text)
      else {
        for (const { name, text } of payload.files) dataTransfer.items.add(new File([text], name))
      }
      const { x, y, width, height } = element.getBoundingClientRect()
      const event = new DragEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        clientX: x + width / 2,
        clientY: y + height / 2,
        dataTransfer,
        relatedTarget: withinWindow ? document.body : null,
      })
      element.dispatchEvent(event)
      return event.defaultPrevented
    },
    { type, payload, withinWindow },
  )
}

/** Drags `files` onto `target` and drops them, returning whether the drop's default was prevented. */
export async function dropFiles(
  page: Page,
  files: DroppedFile[],
  target: Locator = page.getByRole('main'),
): Promise<boolean> {
  await dispatchDrag(target, 'dragenter', { files })
  await dispatchDrag(target, 'dragover', { files })
  return dispatchDrag(target, 'drop', { files })
}
