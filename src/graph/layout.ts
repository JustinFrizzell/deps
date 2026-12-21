import { dagreLayout, type LayoutInput, type Positions } from './dagreLayout'
import LayoutWorker from './layout.worker?worker&inline'

/** A worker kept between layouts, so only the first one pays to start it. */
let idle: Worker | null = null

function layoutInWorker(input: LayoutInput, signal: AbortSignal): Promise<Positions> {
  return new Promise((resolve, reject) => {
    const worker = idle ?? new LayoutWorker()
    idle = null
    const abandon = (reason: unknown) => {
      worker.terminate()
      reject(reason)
    }
    const onAbort = () => abandon(signal.reason)
    signal.addEventListener('abort', onAbort)
    worker.onmessage = ({ data }: MessageEvent<Positions>) => {
      signal.removeEventListener('abort', onAbort)
      idle = worker
      resolve(data)
    }
    worker.onerror = (event) => {
      signal.removeEventListener('abort', onAbort)
      abandon(new Error(event.message))
    }
    worker.postMessage(input)
  })
}

/**
 * Lays out a graph in a web worker, so the page stays responsive (ADR 0002). Aborting stops the
 * worker and rejects. Where the browser or a host page's policy blocks workers, it falls back to
 * the main thread, which freezes the page but still draws the graph.
 */
export async function layout(input: LayoutInput, signal: AbortSignal): Promise<Positions> {
  try {
    return await layoutInWorker(input, signal)
  } catch {
    signal.throwIfAborted()
    return dagreLayout(input)
  }
}
