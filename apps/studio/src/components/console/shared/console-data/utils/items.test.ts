import { describe, expect, test } from 'bun:test'
import type { WhiskersIssue, WhiskersPullRequest, WhiskersReview } from '@/integrations/whiskers'
import { issueRow, patternRow, pullRow, reviewRow, ruleRow } from '../../console-fixtures'
import { alertToConsoleItem } from './alerts'
import {
  isPatternsCut,
  issueToConsoleItem,
  logPatternToConsoleItem,
  pullToConsoleItem,
} from './items'
import { reasonAndPlace, reasonOf } from './reasons'

const issue = (patch: Partial<WhiskersIssue>) =>
  reasonOf(issueToConsoleItem(issueRow(patch), undefined))

function pull(patch: Partial<WhiskersPullRequest>, review: Partial<WhiskersReview> = {}): string {
  const item = pullToConsoleItem(pullRow({ latest: reviewRow(review), ...patch }))
  return item ? reasonOf(item) : 'no item'
}

const log = (hourly: number[]) =>
  reasonOf(logPatternToConsoleItem(patternRow({ hourly }), undefined))

describe('why an issue is here', () => {
  test('the loudest reason once, with the release it happened in', () => {
    const isBack = { badges: ['new', 'regressed'], regressedRelease: 'checkout@4.12.1' } as const
    expect(issue({ ...isBack, badges: [...isBack.badges] })).toBe(
      'came back in checkout@4.12.1 · 19 events',
    )
    expect(issue({ badges: ['regressed'] })).toBe('came back · 19 events')
    expect(issue({ badges: ['new'], firstRelease: 'a'.repeat(40) })).toBe(
      'new in aaaaaaa · 19 events',
    )
    expect(issue({ badges: ['returned'] })).toBe('back from the archive · 19 events')
  })

  test('a spike says how often this hour, when the worker counts it', () => {
    expect(issue({ badges: ['spiking', 'new'], lastHourEvents: 14 })).toBe(
      '14 times this hour · 19 events',
    )
    expect(issue({ badges: ['spiking'] })).toBe('spiking · 19 events')
  })

  test('one that is only somebody’s has nothing but its count', () => {
    expect(issue({ badges: [], eventCount: 1 })).toBe('1 event')
  })

  test('one whose snooze is over moved then, not when it was last seen', () => {
    const [seen, back] = [new Date('2026-12-01T10:00:00Z'), new Date('2026-12-09T10:00:00Z')]
    const at = (patch: Partial<WhiskersIssue>) => issueToConsoleItem(issueRow(patch), undefined).at
    expect(at({ lastSeen: seen, unarchivedAt: back })).toEqual(back)
    expect(at({ lastSeen: back, unarchivedAt: seen })).toEqual(back)
    expect(at({ lastSeen: seen, unarchivedAt: null })).toEqual(seen)
  })

  test('the log lines that repeat its message are counted with it', () => {
    const item = issueToConsoleItem(issueRow({ badges: ['regressed'] }), undefined)
    const echoes = [patternRow({ hourly: [2, 1] }), patternRow({ hourly: [4] })]
    expect(reasonOf({ ...item, echoes })).toBe('came back · 19 events · 7 log lines')
  })
})

describe('why a pull request is here', () => {
  test('what is left to fix, in the words of the Pull requests page', () => {
    const settled = reviewRow({ loopVerdict: 'needs_human', round: 5 })
    const open = { critical: 1, high: 1, medium: 4, low: 0 }
    expect(pull({ latest: settled, settled, open })).toBe('2 left after 5 rounds')
    const early = reviewRow({ loopVerdict: 'needs_human', round: 3 })
    expect(pull({ latest: early, settled: early, open })).toBe('2 left, no progress')
    expect(pull({ open: { critical: 1, high: 0, medium: 0, low: 0 } })).toBe('1 critical to fix')
  })

  test('where it stands, also where the page leaves that to a band', () => {
    expect(pull({}, { status: 'failed', verdict: null })).toBe('review failed')
    expect(pull({ pushes: 3 }, { status: 'running', verdict: null })).toBe('reading push 3')
    expect(pull({ pushes: 3 }, { status: 'pending', verdict: null })).toBe('push 3 waits its turn')
    expect(pull({ headSha: 'b'.repeat(40) })).toBe('not reviewed')
    expect(pull({}, { verdict: 'approve' })).toBe('ready to merge')
    expect(pull({ state: 'merged' })).toBe('merged')
  })

  test('its pane says whose it is and how big, or nothing where nobody said', () => {
    const known = reviewRow({ author: 'ada', additions: 10, deletions: 2 })
    expect(pullToConsoleItem(pullRow({ latest: known }))).toMatchObject({
      author: 'ada',
      diff: '+10 −2',
    })
    const unknown = reviewRow({ author: null, additions: null, deletions: null, title: null })
    const item = pullToConsoleItem(pullRow({ latest: unknown, title: null, number: 7 }))
    expect(item).toMatchObject({ title: 'Pull request #7', author: undefined, diff: undefined })
  })

  test('nobody has reviewed it: there is nothing to say yet, and no item', () => {
    expect(pullToConsoleItem(pullRow({ latest: null }))).toBeNull()
  })
})

describe('why a log pattern is here', () => {
  test('it is logged now; one that stopped says so', () => {
    expect(log([1_200, 3])).toBe('3 log lines this hour')
    expect(log([1])).toBe('1 log line this hour')
    expect(log([4, 0])).toBe('4 log lines today, none this hour')
  })

  test('one that repeats an open issue waits with it, not beside it', () => {
    const isWaiting = (issueId: string | null) =>
      logPatternToConsoleItem(patternRow({ issueId }), undefined).isWaiting
    expect([isWaiting(null), isWaiting('issue-1')]).toEqual([true, false])
  })

  test('its title has an ellipsis where every line differs', () => {
    const pattern = 'charge <id> took <n>.<n>ms'
    expect(logPatternToConsoleItem(patternRow({ pattern }), undefined).title).toBe(
      'charge … took …ms',
    )
  })

  test('a list that ends on a busy one was cut; one that ends on a quiet one was not', () => {
    const many = Array.from({ length: 49 }, () => patternRow())
    expect(isPatternsCut([...many, patternRow({ hourly: [1] })])).toBe(true)
    expect(isPatternsCut([...many, patternRow({ hourly: [1, 0] })])).toBe(false)
    expect(isPatternsCut(many)).toBe(false)
  })
})

test('an alert says it is firing, and what for', () => {
  const rule = ruleRow({ triggers: ['error_rate'], threshold: 20, windowMinutes: 10 })
  expect(reasonOf(alertToConsoleItem(rule))).toBe(
    'alert firing · when a project gets 20 errors in 10 minutes',
  )
})

test('a row reads the reason first, then where it is', () => {
  const project = { name: 'checkout-api' } as Parameters<typeof issueToConsoleItem>[1]
  expect(reasonAndPlace(issueToConsoleItem(issueRow({ badges: ['regressed'] }), project))).toBe(
    'Came back · 19 events · checkout-api',
  )
  const item = pullToConsoleItem(pullRow({ state: 'merged' }))
  expect(item && reasonAndPlace(item)).toBe('Merged · web#7')
})
