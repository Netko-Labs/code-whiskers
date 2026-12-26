import { definePlugin } from 'nitro'

const isSenderGone = (said: unknown): boolean =>
  said instanceof Error && said.cause instanceof DOMException && said.cause.name === 'AbortError'

/**
 * Whoever closes a tab or gives up on an answer is no error of ours. TanStack Start throws the
 * request's abort past every handler, though, prints it in fifty lines, and has no setting for that.
 */
export default definePlugin(() => {
  const print = console.error
  console.error = (...said: unknown[]) => {
    if (!said.some(isSenderGone)) print(...said)
  }
})
