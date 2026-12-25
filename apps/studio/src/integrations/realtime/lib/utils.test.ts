import { describe, expect, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { STUDIO_QUERY_KEY } from '@/integrations/studio-api'
import { WHISKERS_QUERY_KEY, whiskersProjectEnvironmentsQuery } from '@/integrations/whiskers'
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
    const thread = [STUDIO_QUERY_KEY, 'triage-activity', 'netko/api', 'review', '#7']
    const firings = [STUDIO_QUERY_KEY, 'alert-firings']
    const keys = [STUDIO_QUERY_KEY, 'keys']
    const client = clientHolding(issues, triage, thread, firings, keys)
    invalidateMissed(client)
    expect(isStale(client, issues)).toBe(true)
    expect(isStale(client, triage)).toBe(true)
    expect(isStale(client, thread)).toBe(true)
    expect(isStale(client, firings)).toBe(true)
    expect(isStale(client, keys)).toBe(false)
  })
})

describe('topicKeys', () => {
  test('a new line also refreshes when the project was last heard from', () => {
    const keys = topicKeys(['logs'])
    expect(keys).toContainEqual([WHISKERS_QUERY_KEY, 'latest-telemetry'])
    expect(keys).not.toContainEqual([WHISKERS_QUERY_KEY, 'reviews'])
  })

  test('a comment refreshes what people decided and nothing the worker holds', () => {
    expect(topicKeys(['triage'])).toEqual([
      [STUDIO_QUERY_KEY, 'triage'],
      [STUDIO_QUERY_KEY, 'triage-activity'],
    ])
  })

  test('a note somebody else wrote reads the notes again, and what changed about them lately', () => {
    expect(topicKeys(['memory'])).toEqual([
      [STUDIO_QUERY_KEY, 'memory'],
      [STUDIO_QUERY_KEY, 'memory-activity'],
    ])
  })

  test('a pause or a sync somewhere else reads again what a sync writes, and nothing the worker holds', () => {
    expect(topicKeys(['repositories'])).toEqual(
      ['repositories', 'orgs', 'installations', 'members', 'saved-queries'].map((key) => [
        STUDIO_QUERY_KEY,
        key,
      ]),
    )
  })

  test('a busy hour of errors does not read every decision again each second', () => {
    expect(topicKeys(['issues'])).not.toContainEqual([STUDIO_QUERY_KEY, 'triage'])
  })

  test('an error asks again where its project reports from, which may be somewhere new', () => {
    expect(topicKeys(['issues'])).toContainEqual(whiskersProjectEnvironmentsQuery().queryKey)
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
