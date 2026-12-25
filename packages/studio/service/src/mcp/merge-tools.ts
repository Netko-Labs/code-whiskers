import {
  type LoopReadiness,
  type LoopStatus,
  McpMergeInputSchema,
  McpPrInputSchema,
  repository,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import { READ_ONLY_KEY, UNREAD_STATUSES } from './constants'
import { fetchLoopStatus, fetchMergeBrief, fetchReadiness, postLoopMerge } from './loop-client'
import { whyNot, whyReady, whyShut } from './merge-reasons'
import { stackReport, whatHoldsIt } from './stack'
import { holdOf, nextStep, noteOn } from './standing'
import type { McpCaller, MergeVerdict, PrRef, ToolRegistry, ToolResult } from './types'
import {
  accessiblePr,
  fail,
  failWith,
  mergeRefusal,
  nameOf,
  ok,
  textIn,
  withoutStop,
} from './utils'

async function statusOf(ref: PrRef): Promise<LoopStatus | null> {
  const answer = await fetchLoopStatus(ref)
  return 'error' in answer ? null : answer.value
}

async function reasonOf(
  ref: PrRef,
  readiness: LoopReadiness,
  isAgentAllowed: boolean,
): Promise<string> {
  if (readiness.isReady) return whyReady(readiness, isAgentAllowed)
  if (!readiness.isOpen) return whyShut(readiness)
  const own = readiness.isCurrentHead ? whyNot(readiness) : holdOf(await statusOf(ref))
  const below = whatHoldsIt(readiness.stack)
  return [below, own && below ? `and here ${own}` : own].filter(Boolean).join('; ')
}

/** What merge_readiness answers, and what merge_pr checks before it touches GitHub. */
async function mergeVerdict(
  caller: McpCaller,
  asked: string,
): Promise<{ verdict: MergeVerdict } | { failure: ToolResult }> {
  const found = await accessiblePr(caller.userId, asked)
  if ('error' in found) return { failure: fail(found.error) }
  const { ref, repositoryId } = found
  const pr = nameOf(ref)
  const [answer, [settings]] = await Promise.all([
    fetchReadiness(ref),
    db
      .select({ isAgentMergeAllowed: repository.isAgentMergeAllowed })
      .from(repository)
      .where(eq(repository.id, repositoryId)),
  ])
  if ('error' in answer) return { failure: failWith(answer) }
  const isAllowed = settings?.isAgentMergeAllowed ?? false
  if (!answer.value) {
    return {
      verdict: {
        pr,
        readiness: null,
        isAgentMergeAllowed: isAllowed,
        mayMerge: false,
        reason: holdOf(await statusOf(ref)),
      },
    }
  }
  const readiness = answer.value
  return {
    verdict: {
      pr,
      readiness,
      isAgentMergeAllowed: isAllowed,
      mayMerge: readiness.isReady && isAllowed,
      reason: await reasonOf(ref, readiness, isAllowed),
    },
  }
}

export function registerMergeTools(server: ToolRegistry, caller: McpCaller): void {
  server.registerTool(
    'merge_readiness',
    {
      title: 'Merge readiness',
      description:
        'Whether this pull request may be merged now and by whom: the verdict on the current head, CI (check runs and commit statuses), and whether this repository lets agents merge. If may_merge is true, merge with merge_pr; otherwise reason says what is missing: wait or fix it, or hand the PR to a person with the merge brief. A layer of a stack is merged with every open one below it, so all of them have to be ready: stack.below says how each stands.',
      inputSchema: McpPrInputSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ pr }) => {
      const answer = await mergeVerdict(caller, pr)
      if ('failure' in answer) return answer.failure
      const { readiness, isAgentMergeAllowed, mayMerge, reason } = answer.verdict
      const stack = readiness?.stack
      return ok({
        pr: answer.verdict.pr,
        ...readiness,
        ...(stack && { stack: stackReport(stack) }),
        agent_merge_allowed: isAgentMergeAllowed,
        may_merge: mayMerge,
        reason,
      })
    },
  )

  server.registerTool(
    'merge_pr',
    {
      title: 'Merge the pull request',
      description:
        'Merges when merge_readiness says may_merge, with the method this repository allows (GitHub settings and rulesets; several allowed are settled by its history, or by method). auto true turns on GitHub auto-merge instead of waiting, where the review check is required; GitHub then waits for the required checks and no others. A layer of a stack goes in with every open one below it, all or none, and the answer names them; a branch with a merge queue gets it into the queue. "merged": false is no refusal: note says what GitHub is doing, and merge_readiness later whether it is merged. Never bypasses a ruleset; a refusal says why.',
      inputSchema: McpMergeInputSchema,
    },
    async ({ pr, method, auto }) => {
      if (caller.scope !== 'loop') return fail(READ_ONLY_KEY)
      const answer = await mergeVerdict(caller, pr)
      if ('failure' in answer) return answer.failure
      const { verdict } = answer
      // Asked once more, for the first answer got lost: it did what was wanted.
      if (verdict.readiness?.pullState === 'merged') {
        return ok({ merged: true, pr: verdict.pr, note: 'It was merged before this call.' })
      }
      const refusal = mergeRefusal(verdict, auto)
      if (refusal) return fail(`Not merged: ${refusal}.`)
      const isAuto = auto && !verdict.mayMerge
      const merged = await postLoopMerge({
        pr: verdict.pr,
        method,
        isAuto,
        head: verdict.readiness?.head,
      })
      if ('value' in merged) {
        const isBlind = verdict.readiness?.canReadStatuses === false
        const note = [textIn(merged.value, 'note'), isBlind && UNREAD_STATUSES]
          .filter(Boolean)
          .join('; ')
        return ok({ ...merged.value, pr: verdict.pr, ...(note && { note }) })
      }
      return fail(
        merged.isPassing
          ? `${merged.error}, so the merge may or may not have happened: call merge_readiness before you try again.`
          : `Not merged: ${withoutStop(merged.error)}.`,
      )
    },
  )

  server.registerTool(
    'get_merge_brief',
    {
      title: 'Merge brief',
      description:
        'The card a person reads before merging: where the loop ended and why, what it fixed round by round, what is still open, files to look at, and the team notes applied. Also posted on the PR. `note` says when the newest push is not covered: hand it over with the brief.',
      inputSchema: McpPrInputSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ pr }) => {
      const found = await accessiblePr(caller.userId, pr)
      if ('error' in found) return fail(found.error)
      const [answer, status] = await Promise.all([fetchMergeBrief(found.ref), statusOf(found.ref)])
      if ('error' in answer) return failWith(answer)
      if (answer.value) {
        const note = status && noteOn(status, answer.value.head)
        return ok({ ...(note && { note }), ...answer.value })
      }
      return ok(
        `No finished review of ${nameOf(found.ref)}. ${status ? nextStep(status) : ''}`.trim(),
      )
    },
  )
}
