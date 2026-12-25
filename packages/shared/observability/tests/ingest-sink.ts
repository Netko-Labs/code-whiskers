/**
 * A stand-in for code-whiskers' ingest: records what the SDK posts, answers like whiskers. It takes
 * any free port, so that this suite can run in two checkouts at once.
 */
export function createIngestSink() {
  const hits: { path: string; search: string; body: string }[] = []
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url)
      let bytes = new Uint8Array(await request.arrayBuffer())
      if (request.headers.get('content-encoding') === 'gzip') bytes = Bun.gunzipSync(bytes)
      hits.push({ path: url.pathname, search: url.search, body: new TextDecoder().decode(bytes) })
      return Response.json({ id: 'ok' })
    },
  })
  return { hits, port: server.port, stop: () => server.stop(true) }
}
