import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'

interface StudioPost {
  path: string
  body: Record<string, unknown>
}

const LET_IN = { isApproved: true, isKnown: true }

/** A studio on this machine that answers `/api/internal/*` and remembers what it was told. */
export function startFakeStudio() {
  const studio = {
    isAway: false,
    rules: [] as unknown[],
    /** Its word on every installation. */
    standing: LET_IN,
    posts: [] as StudioPost[],
    refused: [] as string[],
    /** What happens while it takes a post. */
    meanwhile: async () => {},
    paths: () => studio.posts.map(({ path }) => path),
    reset() {
      const fresh = { isAway: false, rules: [], standing: LET_IN, posts: [], refused: [] }
      Object.assign(studio, { ...fresh, meanwhile: async () => {} })
    },
    async stop() {
      Object.assign(whiskersEnvConfig.app, before)
      await server.stop(true)
    },
  }
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch: async (request) => {
      if (studio.isAway) return new Response('Bad gateway', { status: 502 })
      const path = new URL(request.url).pathname.replace('/api/internal/', '')
      if (request.method === 'GET') {
        return Response.json(path === 'installation' ? studio.standing : studio.rules)
      }
      // It can be from a test that ran before: a hint waits for up to a second.
      if (path === 'events') return Response.json({})
      const body = (await request.json()) as Record<string, unknown>
      const isOnlyAsked = Array.isArray(body.accounts) && body.accounts.length === 0
      if (!isOnlyAsked) {
        studio.posts.push({ path, body })
        await studio.meanwhile()
      }
      return studio.refused.includes(path)
        ? new Response('down', { status: 503 })
        : Response.json({})
    },
  })
  const before = { ...whiskersEnvConfig.app }
  whiskersEnvConfig.app.internalToken = 'test-token'
  whiskersEnvConfig.app.webBaseUrl = `http://127.0.0.1:${server.port}`
  return studio
}
