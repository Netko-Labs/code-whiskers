import { describe, expect, test } from 'bun:test'
import type { Finding, LlmFinding } from '@code-whiskers/whiskers-domain'
import type { CheckedBlocker, Ruling } from '../recheck'
import type { PriorThread } from '../types'
import { findingFingerprint } from './fingerprint'
import { closeRound } from './round'
import type { RoundInput } from './types'

const REF = { owner: 'acme', repo: 'shop', prNumber: 41 }
const LINEAGE = 'acme/shop#41'
const FILE = 'src/auth/verify-otp.ts'
const URL = 'https://github.com/acme/shop/pull/41#discussion_r1'
function finding(title: string, patch: Partial<LlmFinding> = {}): LlmFinding {
  return {
    file: FILE,
    line: 88,
    severity: 'high',
    category: 'security',
    title,
    body: '',
    suggestion: null,
    evidence: '',
    ...patch,
  }
}

function thread(title: string, patch: Partial<PriorThread> = {}): PriorThread {
  return {
    path: FILE,
    line: 88,
    title,
    severity: 'high',
    isResolved: false,
    isOutdated: false,
    replies: [],
    id: 'PRRT_1',
    url: URL,
    ...patch,
  }
}

function row(title: string, patch: Partial<Finding> = {}): Finding {
  return {
    id: crypto.randomUUID(),
    reviewId: crypto.randomUUID(),
    file: FILE,
    line: 88,
    severity: 'high',
    category: 'security',
    title,
    body: 'Any shopper can verify another shopper’s contact.',
    suggestion: null,
    fingerprint: null,
    doneWhen: null,
    evidence: null,
    sinceRound: null,
    threadUrl: null,
    recheck: null,
    recheckReason: null,
    createdAt: new Date(),
    ...patch,
  }
}

function input(patch: Partial<RoundInput>): RoundInput {
  return {
    ref: REF,
    round: 2,
    fresh: [],
    repeated: [],
    priorThreads: [],
    checked: [],
    previous: [],
    before: [],
    isComplete: true,
    isTooLong: false,
    ...patch,
  }
}

const STILL: Ruling = { outcome: 'open', reason: 'Line 88 still takes any contact.' }
const FIXED: Ruling = {
  outcome: 'fixed',
  reason: 'The caller checks the owner.',
  proof: { file: 'src/auth/route.ts', line: 12, headSha: '9f3013a' },
}

/** An open blocker of an earlier round, what became of it, and whether it was raised again. */
function checked(
  prior: PriorThread,
  ruling: Ruling = STILL,
  raised: LlmFinding[] = [],
): CheckedBlocker {
  return { thread: prior, row: undefined, around: [], gone: null, raised, ruling }
}

const OTP = 'verifyOtp accepts a contact owned by another shopper'
const OTP_REWORDED = 'verifyOtp accepts another shopper contact'

describe('closeRound — finding ids', () => {
  test('a new finding gets an id derived from the PR, file and title', () => {
    const loop = closeRound(input({ fresh: [finding(OTP)] }))
    expect(loop.fresh[0]).toMatchObject({
      fingerprint: findingFingerprint(LINEAGE, FILE, OTP),
      sinceRound: 2,
      threadUrl: null,
    })
    expect(loop.fresh[0]?.fingerprint).toMatch(/^wf_[0-9a-f]{6}$/)
  })

  test('a repeat inherits the id and round its thread carries', () => {
    const open = thread(OTP, { fingerprint: 'wf_7c1e00', round: 1 })
    const loop = closeRound(input({ repeated: [finding(OTP_REWORDED)], priorThreads: [open] }))
    expect(loop.findings[0]).toMatchObject({
      fingerprint: 'wf_7c1e00',
      sinceRound: 1,
      threadUrl: URL,
    })
  })

  test('a thread from before ids existed takes the id of the row it was posted from', () => {
    const legacy = thread(OTP)
    const loop = closeRound(
      input({
        round: 3,
        repeated: [finding(OTP_REWORDED)],
        priorThreads: [legacy],
        previous: [row(OTP, { fingerprint: 'wf_aaaaaa', sinceRound: 1 })],
      }),
    )
    expect(loop.findings[0]).toMatchObject({ fingerprint: 'wf_aaaaaa', sinceRound: 1 })
  })

  test('a finding with no thread inherits from the last review’s matching row', () => {
    const loop = closeRound(
      input({
        repeated: [finding(OTP_REWORDED, { line: null })],
        previous: [row(OTP, { line: null, fingerprint: 'wf_bbbbbb', sinceRound: 1 })],
      }),
    )
    expect(loop.findings[0]?.fingerprint).toBe('wf_bbbbbb')
  })

  test('two findings that want one id never share it', () => {
    const loop = closeRound(
      input({ fresh: [finding(OTP), finding(OTP.toUpperCase(), { line: 120 })] }),
    )
    const [first, second] = loop.fresh
    expect(first?.fingerprint).not.toBe(second?.fingerprint)
  })

  test('raised again after the bot closed it as fixed, it keeps its id on a new thread', () => {
    const closed = thread(OTP, { fingerprint: 'wf_7c1e00', round: 1, isFixed: true })
    const loop = closeRound(input({ fresh: [finding(OTP)], priorThreads: [closed] }))
    expect(loop.fresh[0]).toMatchObject({ fingerprint: 'wf_7c1e00', threadUrl: null })
  })
})

describe('closeRound — carried blockers and the verdict', () => {
  test('an unanswered blocker the delta did not see stays open, with what was stored', () => {
    const open = thread(OTP, { fingerprint: 'wf_7c1e00', round: 1 })
    const loop = closeRound(
      input({
        priorThreads: [open],
        checked: [checked(open)],
        previous: [row(OTP, { fingerprint: 'wf_7c1e00', sinceRound: 1, doneWhen: 'it rejects' })],
      }),
    )
    expect(loop.findings).toHaveLength(1)
    expect(loop.findings[0]).toMatchObject({
      fingerprint: 'wf_7c1e00',
      sinceRound: 1,
      severity: 'high',
      category: 'security',
      doneWhen: 'it rejects',
      threadUrl: URL,
      recheck: 'open',
      recheckReason: 'Line 88 still takes any contact.',
    })
    expect(loop.fresh).toEqual([])
    expect(loop.verdict).toBe('needs_changes')
  })

  test('a repeat the model now rates medium keeps the severity GitHub shows', () => {
    const open = thread(OTP, { severity: 'critical' })
    const loop = closeRound(
      input({
        repeated: [finding(OTP, { severity: 'medium' })],
        priorThreads: [open],
      }),
    )
    expect(loop.findings).toHaveLength(1)
    expect(loop.findings[0]?.severity).toBe('critical')
    expect(loop.verdict).toBe('blocked')
  })

  test('unless somebody answered it', () => {
    const answered = thread(OTP, { severity: 'critical', isResolved: true })
    const loop = closeRound(
      input({
        repeated: [finding(OTP, { severity: 'medium' })],
        priorThreads: [answered],
      }),
    )
    expect(loop.findings).toMatchObject([{ severity: 'medium' }])
    expect(loop.verdict).toBe('mergeable')
  })

  test('one whose line has changed keeps it too, as long as the check leaves it open', () => {
    const open = thread(OTP, { severity: 'critical', isOutdated: true })
    const again = finding(OTP, { severity: 'medium' })
    const after = (ruling: Ruling) =>
      closeRound(
        input({
          repeated: [again],
          priorThreads: [open],
          checked: [checked(open, ruling, [again])],
        }),
      )
    expect(after(STILL)).toMatchObject({ verdict: 'blocked', findings: [{ severity: 'critical' }] })
    expect(after(FIXED)).toMatchObject({ verdict: 'mergeable', findings: [] })
  })

  test('what the code settled is gone, and named by the id it had: fixed, or withdrawn', () => {
    const withdrawn: Ruling = { ...FIXED, outcome: 'withdrawn' }
    const one = thread(OTP, { isOutdated: true, fingerprint: 'wf_19ab00', round: 1 })
    const other = thread('Codes never expire', { fingerprint: 'wf_22cd00', round: 1, line: 40 })
    const loop = closeRound(
      input({
        priorThreads: [one, other],
        checked: [checked(one, FIXED), checked(other, withdrawn)],
      }),
    )
    expect(loop).toMatchObject({ verdict: 'mergeable', findings: [] })
    expect(loop.fixedFingerprints).toEqual(['wf_19ab00'])
    expect(loop.withdrawnFingerprints).toEqual(['wf_22cd00'])
    expect(loop.ruled.map(({ ruling }) => ruling.outcome)).toEqual(['fixed', 'withdrawn'])
  })

  test('raising a settled blocker again where it was does not outweigh the line that settles it', () => {
    const open = thread(OTP, { fingerprint: 'wf_7c1e00', round: 1 })
    const again = finding(OTP_REWORDED, { line: 90 })
    const loop = closeRound(
      input({
        repeated: [again],
        priorThreads: [open],
        checked: [checked(open, FIXED, [again])],
      }),
    )
    expect(loop).toMatchObject({ verdict: 'mergeable', findings: [], fresh: [] })
  })

  test('the same problem in another place is a finding of its own, posted there', () => {
    const open = thread(OTP, { fingerprint: 'wf_7c1e00', round: 1 })
    const [elsewhere, below] = [
      finding(OTP, { file: 'src/auth/resend.ts' }),
      finding(OTP, { line: 140 }),
    ]
    const loop = closeRound(
      input({
        repeated: [elsewhere, below],
        priorThreads: [open],
        checked: [checked(open, FIXED, [elsewhere, below])],
      }),
    )
    expect(loop.verdict).toBe('needs_changes')
    expect(loop.fresh.map(({ file, line }) => `${file}:${line}`)).toEqual([
      'src/auth/resend.ts:88',
      `${FILE}:140`,
    ])
    const ids = loop.fresh.map(({ fingerprint }) => fingerprint)
    expect(new Set([...ids, 'wf_7c1e00']).size).toBe(3)
    expect(loop.fresh).toMatchObject([
      { sinceRound: 2, threadUrl: null },
      { sinceRound: 2, threadUrl: null },
    ])
    expect(loop.fixedFingerprints).toEqual(['wf_7c1e00'])
  })

  test('nothing open, but a file too long to read, is for a human to finish', () => {
    const loop = closeRound(input({ isComplete: false, isTooLong: true }))
    expect(loop).toMatchObject({ verdict: 'needs_human', humanReason: 'unread' })
  })

  test('nothing open on a complete review is mergeable', () => {
    const loop = closeRound(input({ fresh: [finding('Nit', { severity: 'low' })] }))
    expect(loop.verdict).toBe('mergeable')
  })
})
