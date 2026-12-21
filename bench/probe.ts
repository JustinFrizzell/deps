import type { Page } from '@playwright/test'

export interface Timing {
  /** From the input event to the end of the frame that first shows its effect. */
  response: number
  /** The longest the main thread was blocked, from the input until the page went quiet. */
  blocked: number
  /** From the input event to the end of the first frame that redraws the graph, if any did. */
  redrawn: number | null
}

export interface FrameTiming {
  fps: number
  p95: number
}

interface Probe {
  /** Times the next event of this type. */
  arm(type: string): void
  result(): Promise<Timing>
  longestTask(since: number): Promise<number>
  /** How long workers have spent answering messages sent since then. */
  workerTime(since: number): number
  drag(frames: number): Promise<number[]>
  wheel(frames: number): Promise<number[]>
}

declare global {
  interface Window {
    __probe: Probe
  }
}

/** Installs `window.__probe` before the app loads. */
export async function installProbe(page: Page) {
  await page.addInitScript(() => {
    const tasks: { start: number; duration: number }[] = []
    const record = (entries: PerformanceEntryList) => {
      for (const e of entries) tasks.push({ start: e.startTime, duration: e.duration })
    }
    const observer = new PerformanceObserver((list) => record(list.getEntries()))
    observer.observe({ type: 'longtask', buffered: true })

    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    /** Runs `callback` after the current frame has been painted. */
    const afterPaint = (callback: () => void) =>
      requestAnimationFrame(() => {
        const channel = new MessageChannel()
        channel.port1.onmessage = callback
        channel.port2.postMessage(null)
      })
    const longestTask = async (since: number) => {
      // Quiet means no new long task for 300 ms.
      for (let count = -1; count !== tasks.length;) {
        count = tasks.length
        await sleep(300)
        record(observer.takeRecords())
      }
      return Math.max(
        0,
        ...tasks.filter((t) => t.start + t.duration > since).map((t) => t.duration),
      )
    }

    // CPU throttling does not reach workers, so time them separately.
    const jobs: { start: number; duration: number }[] = []
    const { postMessage } = Worker.prototype
    Worker.prototype.postMessage = function (this: Worker, message: unknown) {
      const start = performance.now()
      this.addEventListener(
        'message',
        (event) => jobs.push({ start, duration: event.timeStamp - start }),
        { once: true },
      )
      postMessage.call(this, message)
    }

    // Cytoscape clears its canvases whenever it redraws.
    let onRedraw: (() => void) | null = null
    const { clearRect } = CanvasRenderingContext2D.prototype
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.isConnected) onRedraw?.()
      clearRect.apply(this, args)
    }

    let pending: Promise<Timing> | null = null
    const canvas = () => document.querySelector('canvas')!.parentElement!
    const frames = async (count: number, step: (i: number) => void) => {
      const times: number[] = []
      for (let i = 0; i < count; i++) {
        times.push(await new Promise<number>((resolve) => requestAnimationFrame(resolve)))
        step(i)
      }
      return times.slice(1).map((time, i) => time - times[i]!)
    }

    window.__probe = {
      arm(type) {
        pending = new Promise((resolve) =>
          window.addEventListener(
            type,
            (event) => {
              const start = event.timeStamp
              let redrawn: number | null = null
              onRedraw = () => {
                onRedraw = null
                // Already inside the frame that draws, so the next task follows its paint.
                const channel = new MessageChannel()
                channel.port1.onmessage = () => (redrawn = performance.now() - start)
                channel.port2.postMessage(null)
              }
              afterPaint(() => {
                const response = performance.now() - start
                void longestTask(start).then((blocked) => {
                  onRedraw = null
                  resolve({ response, blocked, redrawn })
                })
              })
            },
            { capture: true, once: true },
          ),
        )
      },
      result: () => pending!,
      longestTask,
      workerTime: (since) =>
        jobs.filter((job) => job.start >= since).reduce((sum, job) => sum + job.duration, 0),
      async drag(count) {
        const target = canvas()
        const fire = (type: string, x: number, y: number) =>
          target.dispatchEvent(
            new MouseEvent(type, {
              bubbles: true,
              cancelable: true,
              view: window,
              clientX: x,
              clientY: y,
              buttons: type === 'mouseup' ? 0 : 1,
            }),
          )
        const at = (i: number) => [40 + 300 * Math.sin(i / 20) ** 2, 680 - (i % 100)] as const
        fire('mousedown', ...at(0))
        const times = await frames(count, (i) => fire('mousemove', ...at(i)))
        fire('mouseup', ...at(count))
        return times
      },
      async wheel(count) {
        const target = canvas()
        return frames(count, (i) =>
          target.dispatchEvent(
            new WheelEvent('wheel', {
              bubbles: true,
              cancelable: true,
              view: window,
              clientX: 640,
              clientY: 360,
              // Zoom in for half the run and back out for the rest.
              deltaY: i < count / 2 ? -6 : 6,
            }),
          ),
        )
      },
    }
  })
}

export function summarise(intervals: number[]): FrameTiming {
  const sorted = [...intervals].sort((a, b) => a - b)
  const mean = intervals.reduce((sum, x) => sum + x, 0) / intervals.length
  return { fps: 1000 / mean, p95: sorted[Math.floor(sorted.length * 0.95)]! }
}

export const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!
