import { setTimeout as sleep } from 'node:timers/promises'

// Shared through the process: the HTTP routes and the server's plugins can be separate module
// graphs, and the plugins are the ones that hear of it.
const STOPPING_KEY = Symbol.for('code-whiskers.stopping')
const registry = globalThis as typeof globalThis & { [STOPPING_KEY]?: AbortController }
const stopping = registry[STOPPING_KEY] ?? new AbortController()
registry[STOPPING_KEY] = stopping

/** The process was told to go. What only waits answers now: nobody new is let in from here on. */
export const announceStop = (): void => stopping.abort()

export const isStopping = (): boolean => stopping.signal.aborted

/** Over early, and without an error, once the process is told to go. */
export const sleepUntilStop = async (ms: number): Promise<void> => {
  await sleep(ms, undefined, { signal: stopping.signal }).catch(() => undefined)
}
