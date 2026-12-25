import type { Finding, LlmFinding } from '@code-whiskers/whiskers-domain'
import type { RoundInput } from '../../src/review/loop/types'
import type { CheckedBlocker, Ruling } from '../../src/review/recheck'
import type { PriorThread } from '../../src/review/types'

const REF = { owner: 'acme', repo: 'shop', prNumber: 41 }
export const LINEAGE = 'acme/shop#41'
export const FILE = 'src/auth/verify-otp.ts'
export const URL = 'https://github.com/acme/shop/pull/41#discussion_r1'
export function finding(title: string, patch: Partial<LlmFinding> = {}): LlmFinding {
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

export function thread(title: string, patch: Partial<PriorThread> = {}): PriorThread {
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

export function row(title: string, patch: Partial<Finding> = {}): Finding {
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

export function input(patch: Partial<RoundInput>): RoundInput {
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

export const STILL: Ruling = { outcome: 'open', reason: 'Line 88 still takes any contact.' }
export const FIXED = {
  outcome: 'fixed',
  reason: 'The caller checks the owner.',
  proof: { file: 'src/auth/route.ts', line: 12, headSha: '9f3013a' },
} satisfies Ruling

/** An open blocker of an earlier round, what became of it, and whether it was raised again. */
export function checked(
  prior: PriorThread,
  ruling: Ruling = STILL,
  raised: LlmFinding[] = [],
): CheckedBlocker {
  return { thread: prior, row: undefined, around: [], gone: null, raised, ruling }
}

export const OTP = 'verifyOtp accepts a contact owned by another shopper'
export const OTP_REWORDED = 'verifyOtp accepts another shopper contact'
