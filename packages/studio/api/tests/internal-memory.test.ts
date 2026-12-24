import { beforeEach, expect, mock, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'

// Config is parsed once per process; another test file may have loaded it first.
studioEnvConfig.whiskers.internalToken = 'internal-test-token'

const kept: unknown[] = []

// Bun keeps a module mock for the rest of the process: spread the real module so later test
// files importing it still find every export.
const realService = await import('@code-whiskers/studio-service')
mock.module('@code-whiskers/studio-service', () => ({
  ...realService,
  dismissFinding: async ({ file }: { file: string }) => {
    kept.push(file)
    return true
  },
  learnMemoryNote: async ({ paths }: { paths: string[] }) => {
    kept.push(paths)
    return { id: 'note' }
  },
}))

const { internalRoutes } = await import('../src/routes/internal')

const post = async (path: string, body: unknown) =>
  (
    await internalRoutes.handle(
      new Request(`http://studio.test/internal/${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer internal-test-token',
        },
        body: JSON.stringify(body),
      }),
    )
  ).status

beforeEach(() => {
  kept.length = 0
})

test('a dismissal on GitHub leaves its note however deep the file lies', async () => {
  const file = `${'services/billing/'.repeat(20)}Invoice.java`
  const repo = 'acme/shop'
  const title = 'Totals skip the last item'
  expect(await post('findings/dismiss', { repo, file, title, note: 'by design' })).toBe(200)
  const note = { repo, kind: 'dont_flag', body: title, source: 'review', actor: 'ana' }
  expect(await post('memory', { ...note, paths: [file] })).toBe(200)
  expect(kept).toEqual([file, [file]])
})
