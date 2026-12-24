const TIMEOUT_MS = 4_000

/** Waits for work the worker does after it has answered. */
export async function until<T>(what: string, look: () => T | undefined | false): Promise<T> {
  const deadline = Date.now() + TIMEOUT_MS
  while (Date.now() < deadline) {
    const found = look()
    if (found) return found
    await Bun.sleep(5)
  }
  throw new Error(`waited ${TIMEOUT_MS} ms for ${what}`)
}
