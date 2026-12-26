import { describe, expect, test } from 'bun:test'
import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import type { PriorThread } from '../types'
import { standingOf, suppressedFindings } from './standing'

const FILE = 'src/auth/session.ts'
const SIGN_IN = 'Session token is logged on sign in'
const SIGN_OUT = 'Session token is logged on sign out'
const url = (comment: number) => `https://github.com/acme/shop/pull/41#discussion_r${comment}`

function row(title: string, patch: Partial<Finding> = {}): Finding {
  return {
    id: crypto.randomUUID(),
    reviewId: 'round-1',
    file: FILE,
    line: 10,
    severity: 'high',
    category: 'security',
    title,
    body: '',
    suggestion: null,
    fingerprint: null,
    doneWhen: null,
    evidence: null,
    sinceRound: 1,
    threadUrl: null,
    recheck: null,
    recheckReason: null,
    createdAt: new Date(),
    ...patch,
  }
}

function thread(title: string, patch: Partial<PriorThread> = {}): PriorThread {
  return {
    path: FILE,
    line: 10,
    title,
    severity: 'high',
    isResolved: false,
    isOutdated: false,
    replies: [],
    ...patch,
  }
}

const seen = (...findings: Finding[]) => ({ reviews: [], findings })
const dismissed = (...titles: string[]) =>
  suppressedFindings(
    titles.map((title) => ({
      itemKind: 'finding',
      itemRef: `${FILE}:${title}`,
      status: 'dismissed',
      note: null,
    })),
  )

const signIn = row(SIGN_IN, { fingerprint: 'wf_in', threadUrl: url(1) })
const signOut = row(SIGN_OUT, { fingerprint: 'wf_out', threadUrl: url(2) })
const threads = [
  thread(SIGN_IN, { fingerprint: 'wf_in', url: url(1) }),
  thread(SIGN_OUT, { fingerprint: 'wf_out', url: url(2) }),
]

describe('a console dismissal', () => {
  test('covers the finding it names and leaves the one worded alike standing', () => {
    const standing = standingOf({
      threads,
      rows: [signIn, signOut],
      history: seen(signIn, signOut),
      suppressed: dismissed(SIGN_IN),
    })
    expect(standing.threads.map(({ isDismissed }) => isDismissed)).toEqual([true, undefined])
    expect([signIn, signOut].map(standing.isOpen)).toEqual([false, true])
  })

  test('made on another pull request says nothing about the file beside the one it names', () => {
    const [here, beside] = ['apps/shop/src/auth/session.ts', 'apps/shop/src/auth/cookie.ts']
    const rows = [
      row('The session token is logged', { file: here, fingerprint: 'wf_here' }),
      row('The session token is logged', { file: beside, fingerprint: 'wf_beside' }),
    ]
    const itemRef = `${here}:Session token gets logged`
    const standing = standingOf({
      threads: null,
      rows,
      history: seen(...rows),
      suppressed: suppressedFindings([
        { itemKind: 'finding', itemRef, status: 'dismissed', note: null },
      ]),
    })
    expect(rows.map(standing.isOpen)).toEqual([false, true])
  })

  test('follows the finding under the title a later round gave it', () => {
    const reworded = {
      ...signIn,
      reviewId: 'round-2',
      title: 'Signing in writes the token to logs',
    }
    const standing = standingOf({
      threads,
      rows: [reworded],
      history: seen(signIn, reworded),
      suppressed: dismissed(SIGN_IN),
    })
    expect(standing.isOpen(reworded)).toBe(false)
  })

  test('made on another pull request covers what is worded like it here', () => {
    const standing = standingOf({
      threads: [thread(SIGN_IN)],
      rows: [],
      history: seen(),
      suppressed: dismissed('The session token is logged at sign in'),
    })
    expect(standing.threads[0]?.isDismissed).toBe(true)
  })
})

describe('a stored finding stands', () => {
  const standsWith = (own: Partial<PriorThread> | null) =>
    standingOf({
      threads: own ? [thread(SIGN_IN, { url: url(1), ...own })] : [],
      rows: [signIn],
      history: seen(signIn),
      suppressed: [],
    }).isOpen(signIn)

  test('until somebody answers its thread or deletes the comment', () => {
    expect(standsWith({})).toBe(true)
    expect(standsWith({ replies: [{ author: 'ana', body: 'intended' }] })).toBe(false)
    expect(standsWith({ isResolved: true })).toBe(false)
    expect(standsWith(null)).toBe(false)
  })

  test('when it never got a thread', () => {
    const standing = standingOf({ threads, rows: [], history: seen(), suppressed: [] })
    expect(standing.isOpen(row('Cookie is not marked secure'))).toBe(true)
  })

  test('when the bot closed its thread as fixed: that is no one’s decision', () => {
    expect(standsWith({ isResolved: true, isFixed: true })).toBe(true)
  })

  test('as unanswered while GitHub does not list the threads', () => {
    const standing = standingOf({
      threads: null,
      rows: [signIn, signOut],
      history: seen(signIn, signOut),
      suppressed: dismissed(SIGN_OUT),
    })
    expect(standing.threads).toMatchObject([
      { title: SIGN_IN, url: url(1), replies: [] },
      { title: SIGN_OUT, isDismissed: true },
    ])
    expect([signIn, signOut].map(standing.isOpen)).toEqual([true, false])
  })
})

describe('a finding that a round let go of, with conversations GitHub refused to close,', () => {
  /** What became of an id, or the comment it was on: null for one whose link nobody kept. */
  type Round = Record<string, number | null | 'fixed' | 'withdrawn'>
  /** On which of these comments, all made under the id `a`, it is open after the rounds. */
  const openOn = (comments: number[], ...rounds: Round[]) => openAs({}, comments, ...rounds)
  const openAs = (own: Partial<PriorThread>, comments: number[], ...rounds: Round[]) => {
    const settled = (round: Round, as: 'fixed' | 'withdrawn') =>
      Object.keys(round).filter((id) => round[id] === as)
    const reviews = rounds.map((round, at) => ({
      id: String(at),
      fixedSinceLastRound: settled(round, 'fixed'),
      withdrawnSinceLastRound: settled(round, 'withdrawn'),
    })) as Partial<Review>[] as Review[]
    const findings = rounds.flatMap((round, at) =>
      Object.entries(round).flatMap(([fingerprint, on]) =>
        typeof on === 'string'
          ? []
          : row(SIGN_IN, {
              reviewId: String(at),
              fingerprint,
              threadUrl: on === null ? null : url(on),
            }),
      ),
    )
    const { threads } = standingOf({
      threads: comments.map((one) => thread(SIGN_IN, { fingerprint: 'a', url: url(one), ...own })),
      rows: [],
      history: { reviews, findings },
      suppressed: [],
    })
    return comments.filter((_, at) => !threads[at]?.isFixed && !threads[at]?.isResolved)
  }
  const fixed = { a: 'fixed' } as const

  test('is open on none that it had by then', () => {
    expect(openOn([1], { a: 1 }, fixed)).toEqual([])
    expect(openOn([1], { a: 1 }, { a: 'withdrawn' })).toEqual([])
    expect(openOn([1, 2], { a: 1 }, fixed, { a: 2 }, fixed)).toEqual([])
    expect(openOn([1, 2], { a: 2 }, fixed, { a: 1 }, fixed)).toEqual([])
    // Nobody knows which one it was on.
    expect(openOn([1, 2], { a: 1 }, fixed, { a: null }, fixed)).toEqual([])
    expect(openOn([1], fixed)).toEqual([])
  })

  test('is open where it came back, and on what it got later', () => {
    expect(openOn([1, 2], { a: 1 }, fixed, { a: 2 })).toEqual([2])
    // As when its row on the later one was answered and is gone.
    expect(openOn([1, 2], { a: 1 }, fixed)).toEqual([2])
    expect(openOn([1, 2], { a: 2 }, fixed, { a: 1 })).toEqual([1])
    expect(openOn([1, 2], { a: 1 }, fixed, { a: 1 })).toEqual([1, 2])
    expect(openOn([1], { a: 1 }, fixed, { a: null })).toEqual([1])
  })

  test('is open for a dismissal taken back on the last one alone, and there unless it was fixed', () => {
    const open = openAs.bind(null, { isReopened: true, isBroughtBack: true })
    const withdrawn = { a: 'withdrawn' } as const
    expect(open([1, 2], { a: 1 }, withdrawn, { a: 2 }, withdrawn)).toEqual([2])
    expect(open([1, 2], { a: 1 }, fixed, { a: 2 }, fixed)).toEqual([])
    // Nobody knows which one was the last.
    expect(open([1], { a: null }, withdrawn)).toEqual([1])
  })

  test('goes by the id of its row where it was open on two', () => {
    const both: Round[] = [{ a: 1 }, fixed, { a: 2 }, { a: 1, b: 2 }]
    expect(openOn([1, 2], ...both, { ...fixed, b: 'fixed' })).toEqual([])
    expect(openOn([1, 2], ...both, { a: 1, b: 'fixed' })).toEqual([1])
  })
})
