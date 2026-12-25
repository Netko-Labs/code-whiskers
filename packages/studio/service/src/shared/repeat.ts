import { createLogger } from '@code-whiskers/logger'
import type { LoopTiming } from './types'

const logger = createLogger('studio-loops')

/**
 * Runs `run` over and over, each time after the last one is done. Returns what ends it. It is no
 * reason for the process to stay.
 */
export function repeat(
  task: string,
  run: () => Promise<void>,
  { firstAfterMs, everyMs }: LoopTiming,
): () => void {
  let isStopped = false
  let timer = setTimeout(tick, firstAfterMs).unref()
  async function tick(): Promise<void> {
    try {
      await run()
    } catch (error) {
      // The database closes under the last pass of a process that stops.
      if (isStopped) return
      logger.warn({ task, err: error }, 'a pass failed; the next one tries again')
    }
    if (!isStopped) timer = setTimeout(tick, everyMs).unref()
  }
  return () => {
    isStopped = true
    clearTimeout(timer)
  }
}
