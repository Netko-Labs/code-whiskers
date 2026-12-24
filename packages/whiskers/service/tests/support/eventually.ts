// A busy machine may take seconds to get to it.
const PATIENCE_MS = 20_000

/** For what happens in the background: `check` is tried until it holds, and its last word counts. */
export async function eventually(check: () => void | Promise<void>): Promise<void> {
  const end = Date.now() + PATIENCE_MS
  while (Date.now() < end) {
    try {
      return await check()
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 2))
    }
  }
  await check()
}
