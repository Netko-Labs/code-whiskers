/** What studio is let in with; a test sets it as the worker's own. */
export const TOKEN = 'internal-test-token'

/** A call of studio's to the loop. The routes come last, or they would hold the real service. */
export async function askLoop(method: string, path: string, body?: unknown, token = TOKEN) {
  const { loopRoutes } = await import('../../src/routes/internal/loop')
  return loopRoutes.handle(
    new Request(`http://whiskers.test/internal/loop/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    }),
  )
}
