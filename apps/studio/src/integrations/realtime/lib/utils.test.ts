import { describe, expect, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { STUDIO_QUERY_KEY } from '@/integrations/studio-api'
import { WHISKERS_QUERY_KEY } from '@/integrations/whiskers'
import { invalidateMissed, parseRealtimeMessage, topicKeys } from './utils'

function clientHolding(...keys: string[][]): QueryClient {
  const client = new QueryClient()
  for (const key of keys) client.setQueryData(key, 'held')
  return client
}

const isStale = (client: QueryClient, key: string[]) =>
  client.getQueryState(key)?.isInvalidated ?? false

describe('invalidateMissed', () => {
  test('a decision made while the socket was down is read again, not only what whiskers holds', () => {
    const issues = [WHISKERS_QUERY_KEY, 'issues', 'list']
    const triage = [STUDIO_QUERY_KEY, 'triage']
    const firings = [STUDIO_QUERY_KEY, 'alert-firings']
    const members = [STUDIO_QUERY_KEY, 'members']
    const client = clientHolding(issues, triage, firings, members)
    invalidateMissed(client)
    expect(isStale(client, issues)).toBe(true)
    expect(isStale(client, triage)).toBe(true)
    expect(isStale(client, firings)).toBe(true)
    expect(isStale(client, members)).toBe(false)
  })
})

describe('topicKeys', () => {
  test('a new line also refreshes when the project was last heard from', () => {
    const keys = topicKeys(['logs'])
    expect(keys).toContainEqual([WHISKERS_QUERY_KEY, 'latest-telemetry'])
    expect(keys).not.toContainEqual([WHISKERS_QUERY_KEY, 'reviews'])
  })

  test('a review that changed refreshes what people decided about its findings as well', () => {
    expect(topicKeys(['reviews'])).toContainEqual([STUDIO_QUERY_KEY, 'triage'])
  })

  test('a key two topics share is asked for once', () => {
    const services = topicKeys(['logs', 'traces']).filter((key) => key[1] === 'services')
    expect(services).toHaveLength(1)
  })
})

describe('parseRealtimeMessage', () => {
  test('a topic newer than this tab does not hide the ones it knows', () => {
    const message = JSON.stringify({ type: 'invalidate', topics: ['reviews', 'later'] })
    expect(parseRealtimeMessage(message)).toEqual({ type: 'invalidate', topics: ['reviews'] })
  })

  test('anything that is not a list of topics is no message', () => {
    expect(parseRealtimeMessage(JSON.stringify({ type: 'invalidate', topics: 7 }))).toBeNull()
  })
})
