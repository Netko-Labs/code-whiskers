import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import type { LoopTiming } from './types'

const logger = createLogger('whiskers-loops')

/** Runs `run` over and over, each time after the last one is done. Returns what ends it. */
export function repeat(
  task: string,
  run: () => Promise<void>,
  { firstAfterMs, everyMs }: LoopTiming,
): () => void {
  let isStopped = false
  let isFailing = false
  let timer = setTimeout(tick, firstAfterMs)
  async function tick(): Promise<void> {
    try {
      await run()
      isFailing = false
    } catch (error) {
      // The database closes under the last pass of a process that stops.
      if (isStopped) return
      logger.warn({ task, err: error }, 'a pass failed; the next one tries again')
      // An outage is one problem, however many passes it lasts.
      if (!isFailing) reportError(error, { tags: { task } })
      isFailing = true
    }
    if (!isStopped) timer = setTimeout(tick, everyMs)
  }
  return () => {
    isStopped = true
    clearTimeout(timer)
  }
}
