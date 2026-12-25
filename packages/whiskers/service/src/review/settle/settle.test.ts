import { describe, expect, test } from 'bun:test'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import type { PriorThread } from '../types'
import { isOpenBlocker, isWaivedBlocker, reviewVerdict, settleFindings } from './settle'
import { suppressedFindings } from './standing'

function finding(
  file: string,
  line: number | null,
  title: string,
  severity: LlmFinding['severity'] = 'high',
): LlmFinding {
  return { file, line, title, severity, category: 'bug', body: '', suggestion: null, evidence: '' }
}

function thread(path: string, line: number, title: string, extra: Partial<PriorThread> = {}) {
  return {
    path,
    line,
    title,
    severity: 'high',
    isResolved: false,
    isOutdated: false,
    replies: [],
    ...extra,
  } satisfies PriorThread
}

describe('settleFindings', () => {
  const raised = 'Too-light primary colors can still be saved'

  test('a thread a human answered or resolved is never raised again', () => {
    const answered = thread('a.tsx', 65, raised, {
      replies: [{ author: 'juan', body: 'Intended — the preview warns instead' }],
    })
    const resolved = thread('b.tsx', 10, raised, { isResolved: true })
    const result = settleFindings(
      [
        finding('a.tsx', 66, 'Primary colors that are too light can be saved'),
        finding('b.tsx', 10, raised),
      ],
      [answered, resolved],
      [],
    )
    expect(result.settled).toHaveLength(2)
    expect(result.fresh).toHaveLength(0)
  })

  test('a thread the bot resolved as fixed settles nothing: raised again, it is news', () => {
    const result = settleFindings(
      [finding('b.tsx', 10, raised)],
      [thread('b.tsx', 10, raised, { isResolved: true, isFixed: true })],
      [],
    )
    expect(result.fresh).toHaveLength(1)
    expect(result.settled).toHaveLength(0)
  })

  test('a 👎 on the comment settles it too', () => {
    const result = settleFindings(
      [finding('a.tsx', 65, raised)],
      [thread('a.tsx', 65, raised, { downvotedBy: 'mina' })],
      [],
    )
    expect(result.settled).toHaveLength(1)
  })

  test('an unanswered thread is a repeat, not a new comment', () => {
    const result = settleFindings([finding('a.tsx', 65, raised)], [thread('a.tsx', 65, raised)], [])
    expect(result.repeated).toHaveLength(1)
  })

  test('a console dismissal settles the reworded finding', () => {
    const suppressed = suppressedFindings([
      { itemKind: 'finding', itemRef: `a.tsx:${raised}`, status: 'dismissed', note: null },
      { itemKind: 'issue', itemRef: 'x', status: 'resolved', note: null },
    ])
    const result = settleFindings(
      [finding('a.tsx', 70, 'Primary colors too light can still be saved')],
      [],
      suppressed,
    )
    expect(suppressed).toHaveLength(1)
    expect(result.settled).toHaveLength(1)
  })

  test('a dismissal is about its own file, and not about the same mistake in the one beside it', () => {
    const title = 'The route has no permission check'
    const [dismissed, beside] = ['apps/shop/src/routes/users.ts', 'apps/shop/src/routes/teams.ts']
    const suppressed = suppressedFindings([
      { itemKind: 'finding', itemRef: `${dismissed}:${title}`, status: 'dismissed', note: null },
    ])
    const raisedBeside = [finding(beside, 11, title)]
    expect(settleFindings(raisedBeside, [], suppressed).fresh).toHaveLength(1)
    // On one pull request a model files the same claim on file after file.
    const here = thread(dismissed, 11, title, { isDismissed: true })
    expect(settleFindings(raisedBeside, [here], suppressed).settled).toHaveLength(1)
  })

  test('a finding is matched to the thread worded most like it, not to the first alike', () => {
    const answered = thread('a.ts', 10, 'Session token is logged on sign in', {
      replies: [{ author: 'ana', body: 'redacted upstream' }],
    })
    const open = thread('a.ts', 40, 'Session token is logged on sign out')
    const result = settleFindings(
      [finding('a.ts', 40, 'Session token is logged on sign out')],
      [answered, open],
      [],
    )
    expect(result).toMatchObject({ settled: [], fresh: [] })
    expect(result.repeated).toHaveLength(1)
  })

  test('something new stays fresh', () => {
    const result = settleFindings([finding('c.ts', 1, 'Unhandled promise rejection')], [], [])
    expect(result.fresh).toHaveLength(1)
  })
})

describe('isOpenBlocker', () => {
  test('a high nobody answered blocks, even once its code moved', () => {
    expect(isOpenBlocker(thread('a.ts', 1, 'Tokens leak into logs'))).toBe(true)
    expect(isOpenBlocker(thread('a.ts', 1, 'Tokens leak', { isOutdated: true }))).toBe(true)
  })

  test('any answer, a fix or a lower severity lets go of it', () => {
    const settled: Partial<PriorThread>[] = [
      { replies: [{ author: 'juan', body: 'intended' }] },
      { isResolved: true },
      { downvotedBy: 'mina' },
      { isDismissed: true },
      { isFixed: true },
      { severity: 'medium' },
    ]
    for (const extra of settled) expect(isOpenBlocker(thread('a.ts', 1, 'x', extra))).toBe(false)
  })
})

test('a blocker is waived by what a person did, never by a look at the code', () => {
  const isWaived = (extra: Partial<PriorThread>) => isWaivedBlocker(thread('a.ts', 1, 'x', extra))
  expect(isWaived({ isResolved: true })).toBe(true)
  expect(isWaived({ replies: [{ author: 'ana', body: 'Later.' }] })).toBe(true)
  expect(isWaived({ downvotedBy: 'ana' })).toBe(true)
  expect(isWaived({})).toBe(false)
  expect(isWaived({ isResolved: true, severity: 'medium' })).toBe(false)
  expect(isWaived({ isResolved: true, isFixed: true })).toBe(false)
  expect(isWaived({ isResolved: true, isWithdrawn: true })).toBe(false)
})

describe('reviewVerdict', () => {
  test('blocks while a blocker is open, and approves only what was read whole', () => {
    expect(reviewVerdict([{ severity: 'medium' }], true)).toBe('approve')
    expect(reviewVerdict([{ severity: 'high' }], true)).toBe('request_changes')
    expect(reviewVerdict([{ severity: 'high' }], false)).toBe('request_changes')
    expect(reviewVerdict([], true)).toBe('approve')
    expect(reviewVerdict([], false)).toBe('comment')
  })
})
