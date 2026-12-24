import { afterAll, expect, test } from 'bun:test'

const hello = Promise.withResolvers<string>()
const postgres = Bun.listen({
  hostname: '127.0.0.1',
  port: 0,
  socket: { data: (_socket, bytes) => hello.resolve(bytes.toString('latin1')) },
})
afterAll(() => postgres.stop(true))

test('a session speaks UTC, and asks for plans made with the values of each query', async () => {
  process.env.DATABASE_URL = `postgres://reader@127.0.0.1:${postgres.port}/whiskers?sslmode=disable`
  const { db } = await import('../src')
  db.execute('select 1').catch(() => {})
  const settings = await hello.promise
  expect(settings).toContain('TimeZone\0UTC\0')
  expect(settings).toContain('plan_cache_mode\0force_custom_plan\0')
})
