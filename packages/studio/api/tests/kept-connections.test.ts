import { afterAll, expect, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { forwardToWhiskers } from '../src/shared'

/** Far more than the connections that stay open. */
const BURST = 200
let opened = 0
const worker = Bun.listen({
  hostname: '127.0.0.1',
  port: 0,
  socket: {
    open: () => {
      opened += 1
    },
    data: async (socket) => {
      await Bun.sleep(10)
      socket.write('HTTP/1.1 200 OK\r\ncontent-length: 2\r\n\r\nok')
    },
  },
})
studioEnvConfig.whiskers.url = `http://127.0.0.1:${worker.port}`
afterAll(() => worker.stop(true))

test('a burst goes over the connections that stay open, and opens none for each request', async () => {
  const send = (path: string) =>
    forwardToWhiskers(
      new Request(`https://whiskers.example${path}`, { method: 'POST', body: '{}' }),
    )
  const paths = Array.from({ length: BURST }, (_, at) =>
    at % 10 === 0 ? '/webhooks/github' : '/api/1/envelope',
  )
  const answers = await Promise.all(paths.map(send))
  expect(answers.map(({ status }) => status)).toEqual(Array(BURST).fill(200))
  expect(opened).toBeLessThanOrEqual(64)
})
