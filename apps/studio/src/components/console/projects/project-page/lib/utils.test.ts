import { describe, expect, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import {
  type WhiskersProject,
  type WhiskersProjectKey,
  whiskersProjectsQuery,
} from '@/integrations/whiskers'
import {
  dropFromLists,
  dsnLabelOf,
  headlineOf,
  keyChangeWords,
  keyDeletionWords,
  keyFailureWords,
  lastUsedWords,
  projectDeletionWords,
  refusalWords,
  signalRowsOf,
  sortKeys,
} from './utils'

const NOW = new Date('2026-10-06T12:00:00Z')
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000)
const DAY = 24 * 60
const key = (patch: Partial<WhiskersProjectKey> = {}): WhiskersProjectKey => ({
  id: 'k1',
  publicKey: 'abc',
  label: 'Default',
  isEnabled: true,
  createdAt: minutesAgo(9 * DAY),
  lastUsedAt: null,
  ...patch,
})
const project = (patch: Partial<WhiskersProject> = {}): WhiskersProject => ({
  id: '1',
  name: 'checkout-api',
  repository: null,
  createdAt: minutesAgo(9 * DAY),
  keys: [key()],
  issues: 0,
  lastEventAt: null,
  ...patch,
})

describe('headlineOf', () => {
  test('receiving, quiet, never and shut are four answers', () => {
    expect(headlineOf(project({ lastLogAt: minutesAgo(4) }), NOW)).toBe(
      'Receiving. The last log came 4m ago.',
    )
    const mixed = project({ lastEventAt: minutesAgo(3 * DAY), lastSpanAt: minutesAgo(5 * DAY) })
    expect(headlineOf(mixed, NOW)).toBe('Quiet. The last error came 3d ago.')
    expect(headlineOf(project(), NOW)).toBe('Nothing received yet.')
    expect(headlineOf(project({ lastEventAt: NOW }), NOW)).toBe(
      'Receiving. The last error came just now.',
    )
    const shut = project({ keys: [key({ isEnabled: false })], lastEventAt: minutesAgo(1) })
    expect(headlineOf(shut, NOW)).toContain('Every client key is disabled')
  })

  test('a test event from the console is named, not passed off as the app', () => {
    const tested = project({ issues: 1, openIssues: 1 })
    expect(headlineOf(tested, NOW)).toContain('The app has not sent anything yet')
    expect(signalRowsOf(tested, NOW)[0]?.words).toBe('Only the test event')
  })
})

describe('signalRowsOf', () => {
  test('each kind says when it last came, and never is said, not hidden', () => {
    const heard = { lastEventAt: minutesAgo(9), lastLogAt: null, openIssues: 12 }
    const rows = signalRowsOf(project(heard), NOW)
    expect(rows.slice(0, 2).map(({ label, words }) => `${label}: ${words}`)).toEqual([
      'Errors: Last one 9m ago',
      'Logs: None received',
    ])
    expect(rows[0]?.action).toBe('12 open issues')
    expect(signalRowsOf(project({ openIssues: 0 }), NOW)[0]?.action).toBe('No open issues')
    expect(signalRowsOf(project(), NOW)[0]?.action).toBe('See issues')
  })

  test('a worker that does not report traces is not taken for a project without any', () => {
    expect(signalRowsOf(project(), NOW)[2]).toMatchObject({ at: undefined, words: '' })
  })

  test('what is missing leads to the steps that send it', () => {
    const platforms = signalRowsOf(project(), NOW).map(({ platform }) => platform)
    expect(platforms).toEqual(['node', 'otlp', 'otlp'])
  })
})

test('what was turned away is told in requests, each limit by itself', () => {
  const perMinute = { errors: 600, telemetry: 30_000 }
  const wordsFor = (errors: number, telemetry: number) =>
    refusalWords(project({ refusedToday: { errors, telemetry, perMinute } }))
  expect(wordsFor(1_240, 0)).toEqual([
    '1,240 requests were turned away today (UTC). The limit is 600 errors a minute.',
  ])
  expect(wordsFor(2, 1)).toEqual([
    '2 requests were turned away today (UTC). The limit is 600 errors a minute.',
    '1 request was turned away today (UTC). The limit is 30,000 log lines and spans a minute.',
  ])
  expect(refusalWords(project({ refusedToday: null }))).toEqual([])
  expect(refusalWords(project())).toEqual([])
})

test('keys in use come first, and the DSN on show says whose it is once there are two', () => {
  const old = key({ id: 'old', label: 'Old', isEnabled: false })
  const main = key({ id: 'main', label: 'Default' })
  const staging = key({ id: 'staging', label: 'staging' })
  expect(sortKeys([old, main, staging]).map(({ id }) => id)).toEqual(['main', 'staging', 'old'])
  expect(dsnLabelOf(project({ keys: [old, main] }))).toBe('DSN')
  expect(dsnLabelOf(project({ keys: [old, main, staging] }))).toBe('DSN of the key Default')
})

describe('deleting a key', () => {
  test('says when it was last used, louder when something still uses it', () => {
    expect(lastUsedWords(key({ lastUsedAt: minutesAgo(4) }), NOW)).toBe('Last used 4m ago')
    expect(keyDeletionWords(key({ lastUsedAt: minutesAgo(4) }), NOW)).toContain(
      'used 4m ago, so something still sends with it',
    )
    expect(keyDeletionWords(key({ lastUsedAt: minutesAgo(40 * DAY) }), NOW)).toBe(
      'It was last used 40d ago. Anything that still has it is refused from now on. A deleted key cannot be brought back; a disabled one can be enabled again.',
    )
    expect(keyDeletionWords(key(), NOW)).toContain('Nothing ever sent with it')
    expect(keyDeletionWords(key({ isEnabled: false, lastUsedAt: minutesAgo(4) }), NOW)).toBe(
      'It was last used 4m ago, and is refused already. A deleted key cannot be brought back.',
    )
  })

  test('disabling the last enabled key says what that stops', () => {
    const off = { kind: 'enable', key: key(), isEnabled: false } as const
    expect(keyChangeWords(off, true)).toContain('Nothing this project sends is accepted now')
    expect(keyChangeWords(off, false)).toBe('Default disabled')
    expect(keyChangeWords({ ...off, isEnabled: true }, false)).toBe('Default enabled')
    expect(keyFailureWords(off, new TypeError('Failed to fetch'))).toBe(
      'Not disabled: the server did not answer. Try again in a moment.',
    )
  })
})

test('deleting a project says what stops and what goes', () => {
  const words = projectDeletionWords(project({ issues: 1_204, keys: [key(), key()] }))
  expect(words).toContain('Its 2 client keys stop working at once.')
  expect(words).toContain('1,204 issues')
  expect(words).toEndWith('Alert rules that watch nothing else go with it.')
  expect(projectDeletionWords(project())).not.toContain('0 issues')
  expect(projectDeletionWords(project())).toContain('Its client key stops working at once.')
  const shut = project({ keys: [key({ isEnabled: false })] })
  expect(projectDeletionWords(shut)).toStartWith('Everything it sent is deleted')
})

test('a deleted project is gone from the list at once, and a list never read stays unread', () => {
  const queryClient = new QueryClient()
  const { queryKey } = whiskersProjectsQuery()
  dropFromLists(queryClient, '7')
  expect(queryClient.getQueryData(queryKey)).toBeUndefined()

  queryClient.setQueryData(queryKey, [project({ id: '7' }), project({ id: '8' })])
  dropFromLists(queryClient, '7')
  expect(queryClient.getQueryData(queryKey)?.map(({ id }) => id)).toEqual(['8'])
})
