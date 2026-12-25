import { describe, expect, test } from 'bun:test'
import type { Finding, LlmFinding } from '@code-whiskers/whiskers-domain'
import type { PriorThread } from '../types'
import { WHOLE_LINES_SINCE } from './constants'
import { earlierBlockers } from './earlier'
import type { EarlierInput } from './types'

const FILE = 'src/auth/verify-otp.ts'
const URL = 'https://github.com/acme/shop/pull/41#discussion_r1'
const OTP = 'verifyOtp accepts a contact owned by another shopper'
const QUOTE = "if (!contact) throw new Error('missing')"

const section = (file: string, hunk: string) =>
  `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n${hunk}`

const DIFF = section(
  FILE,
  `@@ -80,4 +80,5 @@
 export async function verifyOtp(id: string) {
+  const contact = await findContact(id)
+  ${QUOTE}
   return contact
 }
`,
)
/** Rewrites the flagged line. */
const FIX = section(
  FILE,
  `@@ -81,3 +81,3 @@
   const contact = await findContact(id)
-  ${QUOTE}
+  if (contact?.shopperId !== shopperId) throw new Error('missing')
   return contact
`,
)
/** Three lines added far above it. */
const ABOVE = section(
  FILE,
  `@@ -10,2 +10,5 @@
 const LIMIT = 5
+const WINDOW_MS = 60_000
+const RESEND_MS = 30_000
+const DIGITS = 6
 const attempts = new Map()
`,
)

const row: Finding = {
  id: crypto.randomUUID(),
  reviewId: crypto.randomUUID(),
  file: FILE,
  line: 82,
  severity: 'high',
  category: 'security',
  title: OTP,
  body: '',
  suggestion: null,
  fingerprint: 'wf_7c1e00',
  doneWhen: null,
  evidence: QUOTE,
  sinceRound: 1,
  threadUrl: null,
  createdAt: new Date(),
}

const outdated: PriorThread = {
  path: FILE,
  line: 82,
  title: OTP,
  severity: 'high',
  isResolved: false,
  isOutdated: true,
  replies: [],
  id: 'PRRT_1',
  url: URL,
  fingerprint: 'wf_7c1e00',
}

const again = (title: string): LlmFinding => ({
  file: FILE,
  line: 82,
  severity: 'high',
  category: 'security',
  title,
  body: '',
  suggestion: null,
  evidence: '',
})

const pushed = (own: string, raw = own) => ({ from: 'aaaaaaa1', own, raw })

const earlier = (patch: Partial<EarlierInput>) =>
  earlierBlockers({
    threads: [],
    rows: [],
    history: patch.rows ?? [],
    raised: [],
    delta: null,
    diff: DIFF,
    unseen: new Set(),
    ...patch,
  })

function judge(patch: Partial<EarlierInput>) {
  const { open, fixed } = earlier(patch)
  return { open: open.map(({ line }) => line), fixed: fixed.map(({ line }) => line) }
}

const NEITHER = { open: [], fixed: [] }
const withThread = { threads: [outdated], rows: [{ ...row, threadUrl: URL }] }

describe.each([
  ['whose thread GitHub calls outdated', withThread],
  ['that never got a thread', { rows: [row] }],
])('a blocker %s', (_, blocker) => {
  test('stays open where the push did not touch it, at the line it has now', () => {
    expect(judge({ ...blocker, delta: pushed(ABOVE) })).toEqual({ open: [85], fixed: [] })
    expect(judge({ ...blocker, delta: pushed('', ABOVE) })).toEqual({ open: [85], fixed: [] })
    expect(judge({ ...blocker, delta: pushed('') })).toEqual({ open: [82], fixed: [] })
  })

  test('is fixed when the push changed its line and nobody raised it again', () => {
    expect(judge({ ...blocker, delta: pushed(FIX) })).toEqual({ open: [], fixed: [82] })
    expect(judge({ ...blocker, delta: pushed(FIX), raised: [again(OTP)] })).toEqual(NEITHER)
  })

  test('is not fixed by a change next to its line', () => {
    const beside = section(
      FILE,
      `@@ -82,2 +82,3 @@
   ${QUOTE}
+  log.info('found')
   return contact
`,
    )
    expect(judge({ ...blocker, delta: pushed(beside) })).toEqual({ open: [82], fixed: [] })
  })

  test('is not fixed by a change this review could not read', () => {
    const unseen = new Set([FILE])
    expect(judge({ ...blocker, delta: pushed(FIX), unseen })).toEqual({ open: [82], fixed: [] })
  })

  test('is fixed when the push takes its file back out of the pull request', () => {
    const diff = section('src/other.ts', '@@ -1,1 +1,2 @@\n one\n+two\n')
    expect(judge({ ...blocker, diff, delta: pushed('', FIX) })).toEqual({ open: [], fixed: [82] })
    expect(judge({ ...blocker, diff, delta: pushed('') })).toEqual(NEITHER)
  })

  test('is told by the line it quotes when the whole pull request was read again', () => {
    expect(judge(blocker)).toEqual({ open: [82], fixed: [] })
    const diff = DIFF.replace(QUOTE, 'await assertOwner(contact)')
    expect(judge({ ...blocker, diff })).toEqual({ open: [], fixed: [82] })
  })

  test('is let go of when all is read again and nothing shows whether it was fixed', () => {
    const diff = section('src/other.ts', '@@ -1,1 +1,2 @@\n one\n+two\n')
    expect(judge({ ...blocker, diff })).toEqual(NEITHER)
    const rows = blocker.rows.map((quoted) => ({ ...quoted, evidence: null }))
    expect(judge({ ...blocker, rows })).toEqual(NEITHER)
  })

  test('is fixed when its line only gained or lost a part before all of it was read again', () => {
    const now = (line: string) => judge({ ...blocker, diff: DIFF.replace(QUOTE, line) })
    const gone = { open: [], fixed: [82] }
    expect(now(`${QUOTE} // the owner is checked by the caller`)).toEqual(gone)
    expect(now(`if (isStrict) ${QUOTE}`)).toEqual(gone)
    expect(now(QUOTE.replace(" throw new Error('missing')", ''))).toEqual(gone)
    expect(now(`    ${QUOTE}`)).toEqual({ open: [82], fixed: [] })
  })

  test('from before whole lines were kept is open while its quote is a part of one', () => {
    const evidence = "throw new Error('missing')"
    const rows = blocker.rows.map((quoted) => ({ ...quoted, evidence }))
    const before = { ...row, evidence, createdAt: new Date(WHOLE_LINES_SINCE.getTime() - 1) }
    const old = { ...blocker, rows, history: [before, ...rows] }
    expect(judge(old)).toEqual({ open: [82], fixed: [] })
    const diff = DIFF.replace(QUOTE, 'await assertOwner(contact)')
    expect(judge({ ...old, diff })).toEqual({ open: [], fixed: [82] })
    expect(judge({ ...old, history: rows })).toEqual({ open: [], fixed: [82] })
  })
})

describe('earlierBlockers', () => {
  const current = { ...outdated, isOutdated: false }

  test('a blocker GitHub shows on a current line is open, whatever the push touched', () => {
    expect(judge({ threads: [current], delta: pushed(FIX) }).open).toEqual([82])
  })

  test('raising one of two similar blockers again leaves the other open', () => {
    const other = { ...current, line: 120, title: `${OTP} when resending`, url: `${URL}2` }
    const raised = [again(OTP)]
    expect(judge({ threads: [current, other], raised, delta: pushed(ABOVE) }).open).toEqual([120])
  })

  test('answered, already fixed and lesser findings are left alone', () => {
    const threads = [
      { ...outdated, replies: [{ author: 'ana', body: 'wontfix' }] },
      { ...outdated, isResolved: true, isFixed: true },
      { ...outdated, severity: 'medium' as const },
      { ...outdated, isDismissed: true },
    ]
    expect(judge({ threads, delta: pushed(FIX) })).toEqual(NEITHER)
    expect(judge({ rows: [{ ...row, severity: 'low' }], delta: pushed(FIX) })).toEqual(NEITHER)
  })

  test('an outdated thread the last review had let go of is not claimed as fixed', () => {
    expect(judge({ threads: [outdated], delta: pushed(FIX) })).toEqual(NEITHER)
  })

  test('one about a whole file is not fixed by renaming it, only by a change in it', () => {
    const now = 'src/auth/otp/verify.ts'
    const name = `diff --git a/${FILE} b/${now}\nrename from ${FILE}\nrename to ${now}\n`
    const edited = `${name}--- a/${FILE}\n+++ b/${now}\n${FIX.slice(FIX.indexOf('@@'))}`
    const about = { rows: [{ ...row, line: null }], diff: DIFF.replaceAll(FILE, now) }
    expect(earlier({ ...about, delta: pushed(name) }).open).toMatchObject([
      { path: now, line: null },
    ])
    expect(judge({ ...about, delta: pushed(edited) })).toEqual({ open: [], fixed: [null] })
    const unseen = new Set([now])
    expect(judge({ ...about, delta: pushed(edited), unseen })).toEqual({ open: [null], fixed: [] })
  })
})

describe('a blocker somebody opened again after its code had changed', () => {
  const reopened = { ...outdated, isReopened: true }

  test('stays open whatever is pushed or read again, whether the last review counted it or not', () => {
    for (const rows of [[], [{ ...row, line: null, threadUrl: URL }]]) {
      for (const delta of [pushed(FIX), pushed(ABOVE), pushed(''), null]) {
        expect(judge({ threads: [reopened], rows, delta })).toEqual({ open: [null], fixed: [] })
      }
    }
  })

  test('is judged by its line like any other once a review raised it on one', () => {
    const rows = [{ ...row, threadUrl: URL }]
    expect(judge({ threads: [reopened], rows, delta: pushed(ABOVE) }).open).toEqual([85])
    expect(judge({ threads: [reopened], rows, delta: pushed(FIX) }).fixed).toEqual([82])
  })
})
