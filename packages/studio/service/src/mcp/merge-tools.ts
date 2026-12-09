import { McpMergeInputSchema, McpPrInputSchema, repository } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { eq } from 'drizzle-orm'
import { fetchMergeBrief, fetchReadiness, postLoopMerge } from './loop-client'
import type { McpCaller, MergeVerdict, Readiness } from './types'
import { accessibleRepository, fail, mergeRefusal, ok, parsePrRef } from './utils'

function whyNot(readiness: Readiness): string {
  if (!readiness.isCurrentHead) return 'the latest push has not been reviewed yet'
  if (readiness.verdict !== 'mergeable') return `the verdict is ${readiness.verdict}`
  if (readiness.ci === 'failing') return 'CI is failing'
  if (readiness.ci === 'pending') return 'CI is still running'
  return 'the pull request is closed or a draft'
}

/** What merge_readiness answers, and what merge_pr checks before it touches GitHub. */
async function mergeVerdict(
  caller: McpCaller,
  pr: string,
): Promise<{ verdict: MergeVerdict } | { error: string }> {
  const ref = parsePrRef(pr)
  if (!ref) return { error: 'Write the pull request as owner/repo#number.' }
  const repo = await accessibleRepository(caller.userId, ref.slug)
  if (!repo) return { error: `No access to ${ref.slug}.` }
  const [answer, [settings]] = await Promise.all([
    fetchReadiness(ref),
    db
      .select({ isAgentMergeAllowed: repository.isAgentMergeAllowed })
      .from(repository)
      .where(eq(repository.id, repo.id)),
  ])
  if ('error' in answer) return { error: answer.error }
  const isAllowed = settings?.isAgentMergeAllowed ?? false
  if (!answer.value) {
    return {
      verdict: {
        pr,
        readiness: null,
        isAgentMergeAllowed: isAllowed,
        mayMerge: false,
        reason: 'not reviewed yet',
      },
    }
  }
  const readiness = answer.value as Readiness
  const reason = !readiness.isReady
    ? whyNot(readiness)
    : isAllowed
      ? 'mergeable, CI green, and this repository lets agents merge'
      : 'mergeable and CI green, but a human merges in this repository'
  return {
    verdict: {
      pr,
      readiness,
      isAgentMergeAllowed: isAllowed,
      mayMerge: readiness.isReady && isAllowed,
      reason,
    },
  }
}

export function registerMergeTools(server: McpServer, caller: McpCaller): void {
  server.registerTool(
    'merge_readiness',
    {
      title: 'Merge readiness',
      description:
        'Whether this pull request may be merged now and by whom: the verdict on the current head, CI, and whether this repository lets agents merge. If may_merge is true, merge with merge_pr; otherwise stop and hand the PR to a human with the merge brief.',
      inputSchema: McpPrInputSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ pr }) => {
      const answer = await mergeVerdict(caller, pr)
      if ('error' in answer) return fail(answer.error)
      const { readiness, isAgentMergeAllowed, mayMerge, reason } = answer.verdict
      return ok({
        pr,
        ...readiness,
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
        'Merges when merge_readiness says may_merge, with the method this repository allows (GitHub settings and rulesets; several allowed are settled by its history, or by method). auto true turns on GitHub auto-merge instead of waiting, where the review check is required. Never bypasses a ruleset; a refusal says why.',
      inputSchema: McpMergeInputSchema,
    },
    async ({ pr, method, auto }) => {
      if (caller.scope !== 'loop')
        return fail('This key is read-only; create one with the review-loop scope.')
      const answer = await mergeVerdict(caller, pr)
      if ('error' in answer) return fail(answer.error)
      const { verdict } = answer
      const refusal = mergeRefusal(verdict, auto)
      if (refusal) return fail(`Not merged: ${refusal}.`)
      const isAuto = auto && !verdict.mayMerge
      const merged = await postLoopMerge({
        pr,
        method,
        isAuto,
        head: isAuto ? undefined : verdict.readiness?.head,
      })
      if ('error' in merged) return fail(`Not merged: ${merged.error}.`)
      return ok({ ...merged.value, pr })
    },
  )

  server.registerTool(
    'get_merge_brief',
    {
      title: 'Merge brief',
      description:
        'The card a human reads before merging: where the loop ended and why, what it fixed round by round, what is still open, files to look at, and the team notes applied. Also posted on the PR.',
      inputSchema: McpPrInputSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ pr }) => {
      const ref = parsePrRef(pr)
      if (!ref) return fail('Write the pull request as owner/repo#number.')
      if (!(await accessibleRepository(caller.userId, ref.slug)))
        return fail(`No access to ${ref.slug}.`)
      const answer = await fetchMergeBrief(ref)
      if ('error' in answer) return fail(answer.error)
      return answer.value ? ok(answer.value) : ok(`${pr} has not been reviewed yet.`)
    },
  )
}
