import { expect, test } from 'bun:test'

test('a session speaks UTC, whatever zone the server is set to', async () => {
  const { promise: hello, resolve } = Promise.withResolvers<string>()
  const server = Bun.listen({
    hostname: '127.0.0.1',
    port: 0,
    socket: { data: (_, chunk) => resolve(chunk.toString()) },
  })
  process.env.DATABASE_URL = `postgres://app@127.0.0.1:${server.port}/app?sslmode=disable`
  const { db } = await import('../src/db/client')
  const query = db.execute('select 1').catch(() => undefined)

  expect(await hello).toContain('TimeZone\0UTC\0')

  server.stop(true)
  await query
})
