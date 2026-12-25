import { ReviewerCredentialNameSchema } from '@code-whiskers/studio-domain'
import { countOf } from '@/components/shared/stats'
import { ResponseError } from '@/integrations/observability'
import type { Installation, InstanceHealth, InstanceReviewer } from '@/integrations/studio-api'
import { formatAgo } from '@/shared/format-date'
import { formatNames } from '@/shared/format-names'
import { workerSentence } from '../../../../shared/worker-words'
import { CREDENTIAL_LABEL } from '../../../general/ai-reviewer'
import type { Problem, ProblemSources } from './types'

const RECHECK = { kind: 'recheck' } as const

/** Studio answers 502 when the worker told it nothing; any other failure lies on the way here. */
export const isWorkerSilence = (error: unknown): boolean =>
  error instanceof ResponseError && error.status === 502

function workerProblem(status: InstanceHealth['status'], isReviewerSilent: boolean) {
  if (status === 'unreachable') {
    return {
      id: 'worker',
      area: 'worker',
      state: 'broken',
      tone: 'error',
      title: 'Whiskers is not answering',
      detail:
        'Nothing is reviewed or recorded until it does. Check that the worker runs and that `WHISKERS_URL` points at it.',
      action: RECHECK,
    } satisfies Problem
  }
  if (status === 'degraded') {
    return {
      id: 'worker',
      area: 'worker',
      state: 'broken',
      tone: 'error',
      title: 'Whiskers runs without its database',
      detail:
        'Nothing is reviewed or recorded until Postgres answers it. Check the worker’s `DATABASE_URL`.',
      action: RECHECK,
    } satisfies Problem
  }
  if (status === 'refused') {
    return {
      id: 'worker',
      area: 'worker',
      state: 'broken',
      tone: 'error',
      title: 'Whiskers refuses studio',
      detail:
        '`INTERNAL_TOKEN` has to be the same in both apps. Until it is, no page can read what Whiskers holds, and settings made here do not reach it.',
      action: RECHECK,
    } satisfies Problem
  }
  if (!isReviewerSilent) return null
  return {
    id: 'worker',
    area: 'worker',
    state: 'broken',
    tone: 'error',
    title: 'Whiskers runs, but did not say what it reviews with',
    detail:
      'Settings made here may not reach it. Its logs say why; a different `INTERNAL_TOKEN` in the two apps is one reason.',
    action: RECHECK,
  } satisfies Problem
}

/** The worker says what mends each; what stops until then is the same whatever the cause. */
function githubProblems({ app, webhooks }: NonNullable<InstanceReviewer['github']>): Problem[] {
  const broken = { area: 'github', state: 'broken', tone: 'error', action: null } as const
  const problems: Problem[] = []
  if (app) {
    problems.push({
      ...broken,
      id: 'github-app',
      title: 'Whiskers cannot act on GitHub',
      detail: `Nothing there is read or reviewed until it can. ${workerSentence(app)}`,
    })
  }
  if (webhooks) {
    problems.push({
      ...broken,
      id: 'github-webhooks',
      title: 'Whiskers turns GitHub’s webhooks away',
      detail: `No push and no mention gets through. ${workerSentence(webhooks)}`,
    })
  }
  return problems
}

/** The worker's own words, "what is missing — what fails", as a title and a sentence. */
function reviewerProblem(text: string): Problem {
  const [missing = text, consequence = 'reviews fail without it'] = text.split(' — ')
  const key = ReviewerCredentialNameSchema.options.find((name) => missing.includes(name))
  if (!key) {
    return {
      id: text,
      area: 'reviewer',
      state: 'broken',
      tone: 'error',
      title: 'The reviewer cannot start',
      detail: workerSentence(text),
      action: null,
    }
  }
  const isReviewer = consequence.startsWith('reviews')
  return {
    id: text,
    area: 'reviewer',
    state: isReviewer ? 'broken' : 'open',
    tone: isReviewer ? 'error' : 'warning',
    title: `No key for ${CREDENTIAL_LABEL[key]}`,
    detail: `${workerSentence(consequence)} Add it below, or set \`${key}\` in the worker’s env.`,
    action: { kind: 'key', name: key },
  }
}

function waitingProblem(waiting: Installation[], now: Date): Problem | null {
  const [first] = waiting
  if (!first) return null
  const isOne = waiting.length === 1
  const installer = first.installedBy ? `@${first.installedBy}` : 'Someone'
  const since = first.requestedAt ? ` ${formatAgo(first.requestedAt, now)}` : ''
  const who = isOne
    ? `${installer} installed the App there${since}.`
    : `${formatNames(waiting.map(({ login }) => login))}.`
  return {
    id: 'installations',
    area: 'accounts',
    state: 'open',
    tone: 'warning',
    title: isOne
      ? `${first.login} waits for approval`
      : `${countOf(waiting.length, 'GitHub account')} wait for approval`,
    detail: `${who} Nothing there is read or reviewed until a member approves.`,
    action: { kind: 'installations' },
  }
}

/**
 * What stands between this instance and a review, worst first. While the worker is away its last
 * words about GitHub and the reviewer are not repeated: nobody knows whether they still hold.
 */
export function problemsOf(
  { health, reviewer, isReviewerSilent, waiting }: ProblemSources,
  now = new Date(),
): Problem[] {
  const heard = health?.status === 'unreachable' || isReviewerSilent ? undefined : reviewer
  return [
    health ? workerProblem(health.status, isReviewerSilent) : null,
    ...(heard?.github ? githubProblems(heard.github) : []),
    ...(heard?.problems ?? []).map(reviewerProblem),
    waitingProblem(waiting, now),
  ].filter((problem): problem is Problem => problem !== null)
}
