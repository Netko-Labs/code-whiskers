import type { LlmRecheck } from '@code-whiskers/whiskers-domain'
import type { ReviewSession } from '../../src/review'
import { type OpenBlocker, recheckBlockers } from '../../src/review/recheck'
import type { PriorThread } from '../../src/review/types'
import { createTokenTally } from '../../src/shared/llm'
import { CART, CART_DIFF, CART_LINES, SUMS_ALL } from './cart'
import { type FakeGithub, fakeGithub, httpError } from './github'
import { REF } from './pull-request'

export type LlmRuling = LlmRecheck['rulings'][number]
export type RecheckInput = Parameters<typeof recheckBlockers>[0]

/** The files at the head, what each earlier commit is compared to, and what the model answers. */
type RecheckWorld = {
  files: Record<string, string>
  compared: Record<string, string | null | Error>
  /** Those that lie between them. */
  commits: { parents: object[] }[]
  answers: (LlmRecheck | Error)[]
  questions: string[]
  github: FakeGithub
}

export const HEAD = 'cccccccc3'
export const RATE = 'src/rate.ts'
export const LIMITS = 'const MAX_ATTEMPTS = 5'
export const COMPARE = 'GET /repos/{owner}/{repo}/compare/{basehead}'
export const CONTENTS = 'GET /repos/{owner}/{repo}/contents/{path}'

export const priorThread: PriorThread = {
  id: 'PRRT_1',
  url: 'https://github.com/acme/shop/pull/41#discussion_r1',
  path: CART,
  line: 11,
  title: 'Totals skip the last item',
  severity: 'high',
  isResolved: false,
  isOutdated: false,
  replies: [],
  fingerprint: 'wf_000001',
  round: 1,
}

export const blocker = (over: Partial<PriorThread> = {}, more: Partial<OpenBlocker> = {}) => ({
  thread: { ...priorThread, ...over },
  row: undefined,
  around: [11],
  gone: null,
  raised: [],
  ...more,
})

export const ruling = (over: Partial<LlmRuling> = {}): LlmRuling => ({
  blocker: 1,
  ruling: 'open',
  reason: 'Line 11 still slices the first item away.',
  file: null,
  line: null,
  evidence: null,
  ...over,
})
export const FIXED = ruling({
  ruling: 'fixed',
  reason: 'Every item is summed.',
  file: CART,
  line: 11,
  evidence: SUMS_ALL,
})

export function recheckWorld(): RecheckWorld {
  const world: RecheckWorld = {
    files: {
      [CART]: `${'\n'.repeat(9)}export function totalOf(items: Item[]) {\n  ${SUMS_ALL}\n  ${CART_LINES[1]}\n}\n`,
      [RATE]: `// verifyOtp gives up after five attempts\n${LIMITS}\n`,
    },
    compared: {},
    commits: [{ parents: [{}] }],
    answers: [{ rulings: [ruling()] }],
    questions: [],
    github: fakeGithub({
      [CONTENTS]: ({ path }) => {
        const content = world.files[String(path)]
        if (content === undefined) throw httpError(404)
        return { content: Buffer.from(content).toString('base64'), encoding: 'base64' }
      },
      [COMPARE]: ({ basehead, mediaType }) => {
        const diff = world.compared[String(basehead).split('...')[0] ?? ''] ?? null
        if (diff instanceof Error) throw diff
        const status = diff === null ? 'diverged' : 'ahead'
        const { commits } = world
        return mediaType ? diff : { status, files: [], commits, total_commits: commits.length }
      },
    }),
  }
  return world
}

export const sessionIn = (world: RecheckWorld, maxAttempts = 1): ReviewSession => ({
  retry: { maxAttempts, splitsOnTimeout: false },
  review: async () => ({ findings: [], summary: '', verdict: 'approve' }),
  recheck: async (question) => {
    world.questions.push(question)
    const answer = world.answers.length > 1 ? world.answers.shift() : world.answers[0]
    if (answer instanceof Error) throw answer
    return answer ?? { rulings: [] }
  },
  close: async () => {},
})

/** What became of each blocker, in their order. */
export async function rulingsIn(
  world: RecheckWorld,
  blockers: OpenBlocker[],
  over: Partial<RecheckInput> = {},
  asked: ReviewSession = sessionIn(world),
  checkpoint = async () => {},
) {
  const input = {
    ref: REF,
    headSha: HEAD,
    blockers,
    isUnlisted: false,
    history: { reviews: [], findings: [] },
    delta: null,
    diff: CART_DIFF.replace(CART_LINES[0], SUMS_ALL),
    isUnchanged: false,
    unreviewedPaths: [],
    ...over,
  }
  const asking = { session: async () => asked, tokens: createTokenTally(), checkpoint }
  return (await recheckBlockers(input, asking)).map((one) => one.ruling)
}
