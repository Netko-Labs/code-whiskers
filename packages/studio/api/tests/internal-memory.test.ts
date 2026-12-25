import { beforeEach, expect, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { busInto, fakeService } from './support/service'

// Config is parsed once per process; another test file may have loaded it first.
studioEnvConfig.whiskers.internalToken = 'internal-test-token'

const kept: unknown[] = []
const told: string[][] = []

await fakeService({
  realtimeBus: busInto(told),
  dismissFinding: async ({ file }: { file: string }) => {
    kept.push(file)
    return { noteId: null }
  },
  learnMemoryNote: async ({ paths }: { paths: string[] }) => {
    kept.push(paths)
    return { id: 'note' }
  },
})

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
  told.length = 0
})

test('a dismissal on GitHub leaves its note however deep the file lies', async () => {
  const file = `${'services/billing/'.repeat(20)}Invoice.java`
  const repo = 'acme/shop'
  const title = 'Totals skip the last item'
  expect(await post('findings/dismiss', { repo, file, title, note: 'by design' })).toBe(200)
  const note = { repo, kind: 'dont_flag', body: title, source: 'review', actor: 'ana' }
  expect(await post('memory', { ...note, paths: [file] })).toBe(200)
  expect(kept).toEqual([file, [file]])
  // The dismissal came without a note of its own, so only the one that was learned is news.
  expect(told).toEqual([['memory']])
})
