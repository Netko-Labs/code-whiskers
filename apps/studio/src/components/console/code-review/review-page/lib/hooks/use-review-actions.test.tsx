import { afterAll, beforeAll, expect, mock, spyOn, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import type { WhiskersReview } from '@/integrations/whiskers'
import { useConsoleStore } from '../../../../use-console-store'
import type { ReviewActions } from '../types'
import { useReviewActions } from './use-review-actions'

const REVIEW = { owner: 'acme', repo: 'web', prNumber: 7 } as WhiskersReview

beforeAll(() => {
  Object.assign(globalThis, { window: { location: { origin: 'https://studio.test' } } })
})
afterAll(() => {
  mock.restore()
  Reflect.deleteProperty(globalThis, 'window')
})

/** What the page says once the worker has answered "Run again". */
async function saidAfterRerun(answer: Response): Promise<string | undefined> {
  spyOn(globalThis, 'fetch').mockImplementation((async () => answer) as unknown as typeof fetch)
  let actions: ReviewActions | undefined
  const Page = () => {
    actions = useReviewActions(REVIEW)
    return null
  }
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <Page />
    </QueryClientProvider>,
  )
  const { promise, resolve } = Promise.withResolvers<string | undefined>()
  const stop = useConsoleStore.subscribe(({ toast }) => resolve(toast?.message))
  actions?.rerun()
  return await promise.finally(stop)
}

test('"Run again" says what the worker says came of it', async () => {
  const message = 'abc1234 is waiting for its turn.'
  expect(await saidAfterRerun(Response.json({ queued: true, message }))).toBe(message)
  expect(await saidAfterRerun(Response.json({ queued: true }))).toContain('Reviewing #7 again')
})

test('and why nothing started, in the words of the worker', async () => {
  const refused = Response.json({ error: 'This pull request is closed.' }, { status: 409 })
  expect(await saidAfterRerun(refused)).toBe('Not started: This pull request is closed.')
})
