import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { countReviews, getLoopHistory, getRepositoryIssues } from '../../queries'
import { commentableLines } from '../chunk'
import { buildPrContext } from '../context'
import { buildConventionsContext, fetchConventions } from '../conventions'
import { readDecisions } from '../decisions'
import { buildDeltaNote, buildDescriptionContext } from '../delta'
import { fetchPrConversation, fetchPrDiff } from '../github'
import { buildFileManifest } from '../grounding'
import { historyUntil, rowsOf } from '../loop'
import { buildMemoryContext, fetchMemory, markMemoryUsed, memoryForFiles } from '../memory'
import { buildProductionContext, productionSignals } from '../production'
import { standingOf, suppressedFindings } from '../settle'
import { planReading } from './plan'
import type { PullRequestReading, ReadInput } from './types'
import { warnWithout } from './utils'

const logger = createLogger('whiskers-review')

/** Gathers what the pull request, the team and production say, and plans what to read of it. */
export async function readPullRequest(input: ReadInput): Promise<PullRequestReading> {
  const { ref, head, review, options, chunkChars } = input
  const slug = `${ref.owner}/${ref.repo}`
  const [diff, conversation, stored, reviewCount, decisions] = await Promise.all([
    fetchPrDiff(ref),
    fetchPrConversation(ref).catch(
      warnWithout('conversation', { verdicts: [], discussion: [], inline: [] }),
    ),
    getLoopHistory(ref.owner, ref.repo, ref.prNumber),
    countReviews(ref.owner, ref.repo, ref.prNumber, review.createdAt),
    readDecisions(ref),
  ])
  const history = historyUntil(stored, review.createdAt)
  const last = history.reviews.at(-1)
  const previous = last && { review: last, findings: rowsOf(history, last.id) }
  const reading = await planReading({
    ref,
    headSha: head.sha,
    diff,
    previous,
    isForced: options.force ?? false,
    chunkChars,
  })
  const { delta, plan } = reading
  const suppressions = decisions.suppressions ?? []

  const changedFiles = [...commentableLines(diff).keys()]
  // Read at the base branch: the PR's own CLAUDE.md must not rewrite the rules it is judged by.
  const [conventions, notes, issues] = await Promise.all([
    fetchConventions(ref, head.baseSha, changedFiles).catch(warnWithout('conventions', [])),
    fetchMemory(slug, head.title, changedFiles),
    getRepositoryIssues(slug).catch(warnWithout('production errors', [])),
  ])
  const production = productionSignals(issues, changedFiles)
  const memory = buildMemoryContext(memoryForFiles(notes, changedFiles))
  if (plan.chunks.length > 0) markMemoryUsed(memory.noteIds)

  const standing = standingOf({
    threads: decisions.threads,
    rows: previous?.findings ?? [],
    history: history.findings,
    suppressed: suppressedFindings(suppressions),
  })
  const context = [
    memory.text,
    buildConventionsContext(conventions),
    buildProductionContext(production),
    buildDescriptionContext(head.body),
    buildFileManifest(diff),
    delta?.own ? buildDeltaNote(delta.from) : '',
    buildPrContext({
      reviewCount,
      previous: previous && {
        headSha: previous.review.headSha,
        verdict: previous.review.verdict,
        findings: previous.findings.filter(standing.isOpen),
      },
      conversation,
      suppressions,
      threads: decisions.threads ? standing.threads : [],
      botHandle: whiskersEnvConfig.github.botHandle,
    }),
  ]
    .filter(Boolean)
    .join('\n\n')
  if (context) {
    logger.info(
      {
        ...ref,
        contextChars: context.length,
        memoryNotes: memory.noteIds.length,
        memorySkipped: memory.skippedIds,
        liveErrors: production.length,
        conventions: conventions.map((file) => file.path),
        delta: delta?.from ?? null,
      },
      'review has context',
    )
  }
  return { ...reading, diff, context, history, previous, decisions, memory }
}
