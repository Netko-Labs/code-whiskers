// Less than the five seconds a test gets, so what ends it is the check and not the runner.
const PATIENCE_MS = 4_000

/** For what happens in the background: `check` is tried until it holds, and its last word counts. */
export async function eventually<T>(check: () => T | Promise<T>): Promise<T> {
  const end = Date.now() + PATIENCE_MS
  while (Date.now() < end) {
    try {
      return await check()
    } catch {
      await Bun.sleep(5)
    }
  }
  return await check()
}
