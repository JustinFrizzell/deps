import { useEffect } from 'react'

/**
 * Stops a file dropped on a Comparison from replacing it: left alone, the browser would navigate to
 * the file. Drags without files are left alone.
 */
export function IgnoreFileDrops() {
  useEffect(() => {
    const onDrag = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'none'
    }
    window.addEventListener('dragover', onDrag)
    window.addEventListener('drop', onDrag)
    return () => {
      window.removeEventListener('dragover', onDrag)
      window.removeEventListener('drop', onDrag)
    }
  }, [])
  return null
}
