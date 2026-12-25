import { describe, expect, test } from 'bun:test'
import type { Finding, LlmFinding } from '@code-whiskers/whiskers-domain'
import { diffFromFiles } from '../files-diff'
import type { PriorThread } from '../types'
import { openBlockers } from './open'
import type { BlockerInput } from './types'
import { REASON_LOST } from './values'

const FILE = 'apps/shop/src/auth/verify-otp.ts'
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
const OTHER = section('src/other.ts', '@@ -1,1 +1,2 @@\n one\n+two\n')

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
  recheck: null,
  recheckReason: null,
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
const current = { ...outdated, isOutdated: false }

const again = (title: string, over: Partial<LlmFinding> = {}): LlmFinding => ({
  file: FILE,
  line: 82,
  severity: 'high',
  category: 'security',
  title,
  body: '',
  suggestion: null,
  evidence: '',
  ...over,
})

const pushed = (own: string, raw = own) => ({ from: 'aaaaaaa1', own, raw })

const open = (patch: Partial<BlockerInput>) =>
  openBlockers({ threads: [], rows: [], known: [], raised: [], delta: null, diff: DIFF, ...patch })

/** Where each stands, and the lines worth looking at around it. */
const places = (patch: Partial<BlockerInput>) =>
  open(patch).map(({ thread, around }) => ({ at: `${thread.path}:${thread.line}`, around }))

const withThread = { threads: [outdated], rows: [{ ...row, threadUrl: URL }] }

describe.each([
  ['whose thread GitHub calls outdated', withThread],
  ['that never got a thread', { rows: [row] }],
])('a blocker %s', (_, blocker) => {
  test('is followed to the line it has now', () => {
    const moved = [{ at: `${FILE}:85`, around: [85] }]
    expect(places({ ...blocker, delta: pushed(ABOVE) })).toEqual(moved)
    expect(places({ ...blocker, delta: pushed('', ABOVE) })).toEqual(moved)
    expect(places({ ...blocker, delta: pushed('') })).toEqual([{ at: `${FILE}:82`, around: [82] }])
  })

  test('has no line once the push rewrote it, and is looked for where that was', () => {
    expect(places({ ...blocker, delta: pushed(FIX) })).toEqual([
      { at: `${FILE}:null`, around: [82] },
    ])
  })

  test('is found by the line it quotes when there is no push to follow it through', () => {
    expect(places(blocker)).toEqual([{ at: `${FILE}:82`, around: [82] }])
    const longer = DIFF.replace('@@ -80,4 +80,5 @@', '@@ -80,4 +180,5 @@')
    expect(places({ ...blocker, diff: longer })).toEqual([{ at: `${FILE}:182`, around: [182] }])
    const diff = DIFF.replace(QUOTE, 'await assertOwner(contact)')
    expect(places({ ...blocker, diff })).toEqual([{ at: `${FILE}:null`, around: [82] }])
  })

  test('is gone when the pull request leaves its file, whatever says so', () => {
    const left = `This pull request no longer changes \`${FILE}\`.`
    for (const delta of [null, pushed(''), pushed('', FIX)]) {
      expect(open({ ...blocker, diff: OTHER, delta })).toMatchObject([
        { gone: left, thread: { line: null } },
      ])
    }
  })

  test('is gone when the pull request deletes its file', () => {
    const deleted = `diff --git a/${FILE} b/${FILE}\ndeleted file mode 100644\n--- a/${FILE}\n+++ /dev/null\n@@ -1,1 +0,0 @@\n-x\n`
    const unsent = diffFromFiles([{ filename: FILE, status: 'removed', changes: 9_000 }])
    for (const diff of [deleted, unsent]) {
      expect(open({ ...blocker, diff })[0]?.gone).toBe(`This pull request deletes \`${FILE}\`.`)
    }
  })

  test('goes along when its code moves to another file of the pull request', () => {
    const diff = DIFF.replaceAll(FILE, 'apps/shop/src/auth/otp.ts') + OTHER
    expect(places({ ...blocker, diff })).toEqual([
      { at: 'apps/shop/src/auth/otp.ts:82', around: [82] },
    ])
  })
})

describe('openBlockers', () => {
  test('a blocker GitHub shows on a current line stands there', () => {
    expect(places({ threads: [current], delta: pushed(FIX) })).toEqual([
      { at: `${FILE}:82`, around: [82] },
    ])
  })

  test('one GitHub has yet to call outdated is where the diff says, not in a file that is gone', () => {
    const late = { ...withThread, threads: [current] }
    expect(open({ ...late, diff: OTHER, delta: pushed('') })).toMatchObject([
      { gone: `This pull request no longer changes \`${FILE}\`.`, thread: { line: null } },
    ])
    const now = 'apps/shop/src/auth/otp.ts'
    const name = `diff --git a/${FILE} b/${now}\nrename from ${FILE}\nrename to ${now}\n`
    const diff = DIFF.replaceAll(FILE, now)
    expect(places({ ...late, diff, delta: pushed(name) })).toEqual([
      { at: `${now}:82`, around: [82] },
    ])
  })

  test('each finding of this review speaks for the one blocker worded most like it', () => {
    const other = { ...current, line: 120, title: `${OTP} when resending`, url: `${URL}2` }
    const raised = [again(OTP, { line: 90 })]
    expect(open({ threads: [current, other], raised })).toMatchObject([
      { raised, around: [82, 90] },
      { raised: [], around: [120] },
    ])
  })

  test('one that left its file and was found again elsewhere is there now, and not gone', () => {
    const raised = [again(OTP, { file: 'apps/shop/src/auth/resend.ts', line: 7 })]
    const diff = DIFF.replaceAll(FILE, 'apps/shop/src/auth/resend.ts').replace(
      QUOTE,
      'checkOwner(contact)',
    )
    expect(open({ ...withThread, diff, raised })).toMatchObject([
      {
        gone: null,
        thread: { path: 'apps/shop/src/auth/resend.ts', line: 7 },
        around: [7],
        raised,
      },
    ])
  })

  test('answered, already fixed and lesser findings are left alone', () => {
    const threads = [
      { ...outdated, replies: [{ author: 'ana', body: 'wontfix' }] },
      { ...outdated, isResolved: true, isFixed: true },
      { ...outdated, severity: 'medium' as const },
      { ...outdated, isDismissed: true },
    ]
    expect(open({ threads, delta: pushed(FIX) })).toEqual([])
    expect(open({ rows: [{ ...row, severity: 'low' }], delta: pushed(FIX) })).toEqual([])
  })

  test('an outdated thread the last review had let go of is not asked about again', () => {
    expect(open({ threads: [outdated], known: [row], delta: pushed(FIX) })).toEqual([])
  })

  test('one that only a review without an end had posted is, wherever its code is now', () => {
    const known = [{ ...row, title: 'Sessions never expire', fingerprint: 'wf_000009' }]
    expect(places({ threads: [outdated], known, delta: pushed(FIX) })).toEqual([
      { at: `${FILE}:null`, around: [82] },
    ])
  })

  test('a file GitHub may have left out of its list has not left the pull request', () => {
    const files = Array.from({ length: 3_000 }, (_, at) => ({
      filename: `vendor/${at}.ts`,
      status: 'added',
    }))
    expect(open({ ...withThread, diff: diffFromFiles(files) })).toMatchObject([
      { gone: null, thread: { path: FILE, line: null } },
    ])
    const elsewhere = { filename: 'src/a.ts', status: 'added', patch: `@@ -0,0 +1,1 @@\n+${QUOTE}` }
    const shown = { ...withThread, threads: [current], diff: diffFromFiles([elsewhere, ...files]) }
    expect(places(shown)).toEqual([{ at: `${FILE}:82`, around: [82] }])
    expect(open({ ...withThread, diff: diffFromFiles(files.slice(1)) })).toMatchObject([
      { gone: `This pull request no longer changes \`${FILE}\`.` },
    ])
  })

  test('a quote that every file has does not say where the code went', () => {
    const diff = DIFF.replaceAll(FILE, 'apps/shop/src/auth/otp.ts')
    expect(open({ rows: [{ ...row, evidence: 'return' }], diff })).toMatchObject([
      { gone: `This pull request no longer changes \`${FILE}\`.` },
    ])
  })

  test('one whose conversation the bot closed in a review that never ended is let go', () => {
    const closed = { ...current, isResolved: true, isFixed: true }
    expect(open({ threads: [closed], rows: [{ ...row, threadUrl: URL }] })).toMatchObject([
      { gone: REASON_LOST, thread: { id: closed.id } },
    ])
    // Raised again since that was closed, in a conversation nobody could link it to.
    expect(open({ threads: [closed], rows: [row] })).toMatchObject([{ gone: null }])
  })

  test('one about a whole file goes along when that is renamed', () => {
    const now = 'apps/shop/src/auth/otp/verify.ts'
    const name = `diff --git a/${FILE} b/${now}\nrename from ${FILE}\nrename to ${now}\n`
    const about = { rows: [{ ...row, line: null }], diff: DIFF.replaceAll(FILE, now) }
    expect(places({ ...about, delta: pushed(name) })).toEqual([{ at: `${now}:null`, around: [] }])
  })

  test('what somebody opened again is asked about, and never gone by itself', () => {
    const reopened = { ...outdated, isReopened: true }
    for (const rows of [[], [{ ...row, line: null, threadUrl: URL }]]) {
      for (const delta of [pushed(FIX), pushed(''), null]) {
        expect(open({ threads: [reopened], rows, delta })).toHaveLength(1)
        expect(open({ threads: [reopened], rows, delta, diff: OTHER })).toMatchObject([
          { gone: null, thread: { isReopened: true } },
        ])
      }
    }
  })
})
