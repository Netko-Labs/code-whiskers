import { afterAll, expect, mock, spyOn, test } from 'bun:test'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { withWindow } from '@/shared/open-window'
import { alertRuleQuery } from './queries'

withWindow()
afterAll(() => mock.restore())

test('a refresh asks once for a rule that is not there, also when the crumb read it last', async () => {
  const refuse = async () => Response.json({ error: 'no such rule' }, { status: 404 })
  const asked = spyOn(globalThis, 'fetch').mockImplementation(refuse as unknown as typeof fetch)
  const client = new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 0 } } })
  const query = alertRuleQuery('no-id')
  const editor = new QueryObserver(client, query)
  const leave = editor.subscribe(() => {})
  await editor.refetch({ cancelRefetch: false })
  expect(asked).toHaveBeenCalledTimes(1)

  new QueryObserver(client, { ...query, enabled: false })
  await client.invalidateQueries({ queryKey: query.queryKey })
  expect(asked).toHaveBeenCalledTimes(2)
  leave()
})
