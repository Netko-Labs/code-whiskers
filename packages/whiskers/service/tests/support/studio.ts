import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'

interface StudioPost {
  path: string
  body: Record<string, unknown>
}

/** A studio on this machine that answers `/api/internal/*` and remembers what it was told. */
export function startFakeStudio() {
  const studio = {
    rules: [] as unknown[],
    posts: [] as StudioPost[],
    refused: [] as string[],
    paths: () => studio.posts.map(({ path }) => path),
    reset() {
      Object.assign(studio, { rules: [], posts: [], refused: [] })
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
      const path = new URL(request.url).pathname.replace('/api/internal/', '')
      if (request.method === 'GET') return Response.json(studio.rules)
      // Either can be from a test that ran before: a hint waits for up to a second, and a reopened
      // issue is reported again and again for two minutes.
      if (path === 'events' || path === 'issues/transition') return Response.json({})
      studio.posts.push({ path, body: (await request.json()) as Record<string, unknown> })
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
