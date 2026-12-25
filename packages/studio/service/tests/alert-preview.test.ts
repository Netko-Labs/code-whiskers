import { afterAll, beforeEach, expect, spyOn, test } from 'bun:test'
import { AlertPreviewSchema } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { previewAlertRule } from '../src/alerts'
import { projectsInWhiskers, WhiskersRefusal } from '../src/whiskers'
import { addOrganizations, connectWhiskers, NETKO } from './support'

const DRAFT = AlertPreviewSchema.parse({
  installationId: NETKO,
  triggers: ['new_issue'],
  environment: 'prod\0',
})
const WEEK = { count: 3, days: [0, 0, 0, 0, 0, 1, 2], isCapped: false }

connectWhiskers()
const worker = spyOn(globalThis, 'fetch')
const answering = (respond: () => Response) => {
  worker.mockImplementation((async () => respond()) as unknown as typeof fetch)
  return previewAlertRule('juan', DRAFT)
}
afterAll(() => worker.mockRestore())

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addOrganizations()
})

test('a draft is counted by the worker', async () => {
  expect(await answering(() => Response.json(WEEK))).toEqual(WEEK)
})

test('what the worker will not take comes back with its reason', async () => {
  const error = 'Text cannot hold a NUL character'
  const refusal = await answering(() => Response.json({ error }, { status: 422 }))
  expect(refusal).toEqual(new WhiskersRefusal(error))
  // The check in front of its route says it in another field.
  const detail = 'Too big: expected number to be <=1440'
  const invalid = { type: 'validation', title: 'Validation Error', status: 422, detail }
  const named = await answering(() => Response.json(invalid, { status: 422 }))
  expect(named).toEqual(new WhiskersRefusal(detail))
  const unsaid = await answering(() => Response.json({ type: 'validation' }, { status: 422 }))
  expect(unsaid).toBeInstanceOf(WhiskersRefusal)
  expect(unsaid).toHaveProperty('reason', expect.stringContaining('another version'))
  // What no person typed has nobody to hear the reason: there it is no answer, as ever.
  expect(await projectsInWhiskers()).toBeNull()
})

test.each([
  ['away', () => Promise.reject(new TypeError('Unable to connect')) as never],
  ['broken', () => new Response('oops', { status: 500 })],
  ['of another token', () => Response.json({ error: 'unauthorized' }, { status: 401 })],
  ['making no sense', () => Response.json({})],
])('a worker that is %s gave no answer', async (_, respond) => {
  expect(await answering(respond)).toBe('unavailable')
})
