import { afterEach, describe, expect, mock, test } from 'bun:test'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { ResponseError } from '@/integrations/observability'
import { viewerQuery } from '@/integrations/studio-api'
import { recheckAccess, recheckOnRefusal } from './utils'

const { queryKey } = viewerQuery()
const refusal = new ResponseError('no', 403)

function consoleWith(answer: () => Promise<unknown>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const ask = mock(answer)
  const observer = new QueryObserver(client, {
    queryKey,
    queryFn: ask,
    initialData: { hasAccess: true },
    staleTime: Number.POSITIVE_INFINITY,
  })
  const stop = observer.subscribe(() => {})
  stops.push(stop)
  return { client, ask }
}

const stops: (() => void)[] = []
afterEach(() => {
  for (const stop of stops.splice(0)) stop()
})

describe('recheckOnRefusal', () => {
  test('several refused reads ask once who is here, and the answer reaches the gate', async () => {
    const { client, ask } = consoleWith(async () => ({ hasAccess: false }))
    for (const key of ['issues', 'orgs', 'logs']) recheckOnRefusal(client, refusal, [key])
    await Bun.sleep(5)
    expect(ask).toHaveBeenCalledTimes(1)
    expect(client.getQueryData<unknown>(queryKey)).toEqual({ hasAccess: false })
  })

  test('a server fault is not a question about the person', async () => {
    const { client, ask } = consoleWith(async () => ({ hasAccess: false }))
    recheckOnRefusal(client, new ResponseError('down', 502), ['issues'])
    recheckOnRefusal(client, new TypeError('offline'), ['issues'])
    await Bun.sleep(5)
    expect(ask).not.toHaveBeenCalled()
  })

  test('the question itself, refused, is not asked again', async () => {
    const { client, ask } = consoleWith(async () => ({}))
    recheckOnRefusal(client, new ResponseError('gone', 401), queryKey)
    await Bun.sleep(5)
    expect(ask).not.toHaveBeenCalled()
  })
})

describe('recheckAccess', () => {
  test('a clear answer decides; one that never came changes nothing', async () => {
    const getsIn = (answer: () => Promise<unknown>) => recheckAccess(consoleWith(answer).client)
    expect(await getsIn(async () => ({ hasAccess: true }))).toBe(true)
    expect(await getsIn(async () => ({ hasAccess: false }))).toBe(false)
    expect(await getsIn(() => Promise.reject(new ResponseError('signed out', 401)))).toBe(false)
    expect(await getsIn(() => Promise.reject(new ResponseError('down', 502)))).toBe(true)
    expect(await getsIn(() => Promise.reject(new TypeError('offline')))).toBe(true)
  })
})
