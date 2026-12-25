import {
  type LoopStatus,
  McpFindingsInputSchema,
  McpPrInputSchema,
  McpReplyInputSchema,
  McpWaitInputSchema,
  WAIT_MAX_SECONDS,
} from '@code-whiskers/studio-domain'
import { getMemoryForRepository } from '../queries/memory'
import { READ_ONLY_KEY } from './constants'
import {
  fetchLoopReview,
  fetchLoopStatus,
  fetchReviewAndStatus,
  postLoopReply,
  postLoopReviewRequest,
} from './loop-client'
import { nextAfterFixed, nextStep, noteOn, statusReport } from './standing'
import type { McpCaller, PrRef, ToolRegistry, ToolResult } from './types'
import {
  accessiblePr,
  commitIn,
  fail,
  failWith,
  nameOf,
  ok,
  reviewAnswer,
  withoutStop,
} from './utils'
import { NEXT_AFTER_REPLY } from './values'
import { waitForReview } from './wait'

async function withPr(
  caller: McpCaller,
  value: string,
  run: (pr: PrRef) => Promise<ToolResult>,
): Promise<ToolResult> {
  const found = await accessiblePr(caller.userId, value)
  return 'error' in found ? fail(found.error) : run(found.ref)
}

/** What the review of the newest push says of a finding; null when there is none, or no answer. */
async function openFinding(pr: PrRef, id: string, { state, reviewedHead }: LoopStatus) {
  if (state !== 'completed') return null
  const review = await fetchLoopReview(pr, reviewedHead)
  if ('error' in review || !review.value) return null
  const { blockers, suggestions } = review.value
  return [...blockers, ...suggestions].find((finding) => finding.id === id) ?? null
}

/** Whiskers may not have heard yet of the push an agent names. */
async function whatClosesIt(pr: PrRef, id: string, message: string): Promise<string> {
  const status = await fetchLoopStatus(pr, commitIn(message))
  if ('error' in status) return nextAfterFixed(null)
  return nextAfterFixed(status.value, await openFinding(pr, id, status.value))
}

export function registerReviewTools(server: ToolRegistry, caller: McpCaller): void {
  server.registerTool(
    'review_status',
    {
      title: 'Review status',
      description:
        'Where the newest push of a pull request stands (state: none, queued, running, completed, failed, superseded, paused or closed), why its review failed, and what the last finished review said: verdict (mergeable, needs_changes, blocked, needs_human), round, open blockers, the commit it read (reviewed_head), what it could not read (incomplete) and what else it went without (remarks). `next` says what to do now. Cheap; call it first.',
      inputSchema: McpPrInputSchema,
      annotations: { readOnlyHint: true },
    },
    ({ pr }) =>
      withPr(caller, pr, async (ref) => {
        const answer = await fetchLoopStatus(ref)
        return 'error' in answer ? failWith(answer) : ok(statusReport(answer.value))
      }),
  )

  server.registerTool(
    'get_findings',
    {
      title: 'Get findings',
      description:
        'The blockers and suggestions from the latest finished review. By default a to-fix digest: the verdict and round, a note when a newer push is not covered, what the review went without or could not check again, then one line per blocker (file:line · severity · claim · done when · id) and per suggestion. One that was checked again says what the code still misses. detail "full" adds why each is a problem, the fix the reviewer proposed, the code it quotes and the GitHub thread. Fix every blocker until done_when holds, or reply_to_finding with kind "disagree" and the evidence.',
      inputSchema: McpFindingsInputSchema,
      annotations: { readOnlyHint: true },
    },
    ({ pr, detail }) =>
      withPr(caller, pr, async (ref) => {
        const { review, status: answer } = await fetchReviewAndStatus(ref)
        if ('error' in review) return failWith(review)
        const status = 'error' in answer ? null : answer.value
        if (review.value) {
          const note = status && noteOn(status, review.value.head)
          return reviewAnswer(review.value, detail, note, status?.mayAskAgain)
        }
        return ok(`No finished review of ${nameOf(ref)}. ${status ? nextStep(status) : ''}`.trim())
      }),
  )

  server.registerTool(
    'wait_for_review',
    {
      title: 'Wait for review',
      description: `After you push, waits until CodeWhiskers has reviewed that commit (a push starts its review by itself), then returns the to-fix digest: verdict, round, and one line per blocker and suggestion, enough to start fixing without get_findings. detail "full" returns every field. One call waits ${WAIT_MAX_SECONDS} seconds at most and a review takes minutes: while the answer says it is not done, call again with the same commit. An error means waiting longer is no use, and says what to do instead.`,
      inputSchema: McpWaitInputSchema,
      annotations: { readOnlyHint: true },
    },
    ({ pr, ...request }) => withPr(caller, pr, (ref) => waitForReview(ref, request)),
  )

  server.registerTool(
    'request_review',
    {
      title: 'Request another review',
      description:
        'Asks for the newest push to be reviewed again after its review failed (review_status says "failed"), or when the model gave no answer about part of it (the digest says "Incomplete", or that a blocker could not be checked again). Not for a fresh push, which is reviewed by itself, nor to argue with a verdict: it refuses in every other state, and after three reviews of the same push. Call wait_for_review afterwards.',
      inputSchema: McpPrInputSchema,
    },
    ({ pr }) =>
      withPr(caller, pr, async (ref) => {
        if (caller.scope !== 'loop') return fail(READ_ONLY_KEY)
        const answer = await postLoopReviewRequest(ref)
        if ('error' in answer) return fail(`No new review: ${withoutStop(answer.error)}.`)
        const { state, message } = answer.value
        return state === 'started' || state === 'running'
          ? ok(`${message} Call wait_for_review with the same commit.`)
          : fail(`No new review: ${message}`)
      }),
  )

  server.registerTool(
    'reply_to_finding',
    {
      title: 'Reply to a finding',
      description:
        'Answers a finding on its GitHub thread, labelled as you, so the pull request keeps the whole conversation. kind "fixed" names the commit, and is told what is left until the finding closes. "disagree" gives evidence: a separate checker reads the code and answers on the thread within minutes, once per finding and round; a finding it withdraws is gone from get_findings and the verdict follows without a push, one that stands says there what is still missing, and arguing never adds a don\'t-flag note. "question" asks, and is answered on the thread too. Never answer a finding or resolve its conversation with `gh`: under your person\'s account that is their own decision, and nothing is checked.',
      inputSchema: McpReplyInputSchema,
    },
    ({ pr, id, kind, message }) =>
      withPr(caller, pr, async (ref) => {
        if (caller.scope !== 'loop') return fail(READ_ONLY_KEY)
        const reply = { pr: nameOf(ref), id, kind, message, agent: caller.name }
        const posted = await postLoopReply(reply)
        if ('value' in posted) {
          const next =
            kind === 'fixed' ? await whatClosesIt(ref, id, message) : NEXT_AFTER_REPLY[kind]
          return ok({ posted: posted.value.url, next })
        }
        return fail(
          posted.isPassing
            ? `${posted.error}, so the reply may or may not be on the thread: look there before you send it again.`
            : posted.error,
        )
      }),
  )

  server.registerTool(
    'get_pr_context',
    {
      title: 'Pull request context',
      description:
        'What the reviewer knows about this repository (team rules, things not to flag, lessons, how the code works) plus where the newest push stands and what the latest finished review said. Read it before changing code so the first push already follows the rules.',
      inputSchema: McpPrInputSchema,
      annotations: { readOnlyHint: true },
    },
    ({ pr }) =>
      withPr(caller, pr, async (ref) => {
        const [notes, { status, review }] = await Promise.all([
          getMemoryForRepository(ref.slug),
          fetchReviewAndStatus(ref),
        ])
        return ok({
          memory: notes.map(({ id, kind, body, paths }) => ({ id, kind, body, paths })),
          status: 'error' in status ? { error: status.error } : statusReport(status.value),
          review: 'error' in review ? { error: review.error } : review.value,
        })
      }),
  )
}
