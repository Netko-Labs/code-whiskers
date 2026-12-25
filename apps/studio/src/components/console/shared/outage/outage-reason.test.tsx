import { expect, test } from 'bun:test'
import { type QueryClient, QueryObserver } from '@tanstack/react-query'
import { ErrorState, LoadNote } from '@/components/shared/empty-state'
import { ResponseError } from '@/integrations/observability'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { OutageReason } from './outage-reason'

/** A page whose reads are all on screen and ended like this. */
const pageAfter = async (...ends: Error[]) =>
  proseOf(
    await renderPage(
      <OutageReason>
        <ErrorState title="Issues did not load" onRetry={() => {}} />
        <LoadNote onRetry={() => {}}>The timeline did not load.</LoadNote>
      </OutageReason>,
      {
        seed: (queryClient) => {
          for (const [index, end] of ends.entries()) {
            failRead(queryClient, [index], end)
            new QueryObserver(queryClient, { queryKey: [index] }).subscribe(() => {})
          }
        },
      },
    ),
  )

test('an organization with more projects than one question takes hears that, and is not told to try again', async () => {
  const tooMany = new ResponseError('at most 1000 projects at once', 422)
  const reason = 'At most 1000 projects at once. Narrow the scope or the filters.'
  expect(await pageAfter(tooMany, tooMany)).toBe(
    `Issues did not load ${reason} The timeline did not load. ${reason}`,
  )
})

test('a server that said nothing is asked again, also where something else was refused', async () => {
  const silent = new ResponseError('whiskers responded 502', 502)
  const words =
    'Issues did not load The server did not answer. Try again The timeline did not load. Try again'
  expect(await pageAfter(silent)).toBe(words)
  expect(await pageAfter(silent, new ResponseError('no such project', 404))).toBe(words)
})

test('asking again shows on the button, and only for as long as it takes', async () => {
  const saidWhile = async (fetchStatus: 'fetching' | 'idle') => {
    const failure = <ErrorState title="Issues did not load" onRetry={() => {}} />
    const seed = (queryClient: QueryClient) => {
      failRead(queryClient, ['issues'])
      new QueryObserver(queryClient, { queryKey: ['issues'] }).subscribe(() => {})
      queryClient
        .getQueryCache()
        .find({ queryKey: ['issues'] })
        ?.setState({ fetchStatus, errorUpdateCount: 1 })
    }
    return proseOf(await renderPage(<OutageReason>{failure}</OutageReason>, { seed }))
  }
  expect(await saidWhile('fetching')).toEndWith('The server did not answer. Trying…')
  expect(await saidWhile('idle')).toEndWith('The server did not answer. Try again')
})
