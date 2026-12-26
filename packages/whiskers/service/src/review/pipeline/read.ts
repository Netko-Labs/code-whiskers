import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { countReviews, getLoopHistory, getRepositoryIssues } from '../../queries'
import { commentableLines, filesIn, isTakenForOutput } from '../chunk'
import { buildPrContext } from '../context'
import { buildConventionsContext, fetchConventions } from '../conventions'
import { readDecisions } from '../decisions'
import { buildDeltaNote, buildDescriptionContext, buildRereadNote, fetchChange } from '../delta'
import { fetchPrConversation } from '../github'
import { buildFileManifest } from '../grounding'
import { historyUntil, rowsOf } from '../loop'
import { buildMemoryContext, fetchMemory, markMemoryUsed, memoryForFiles } from '../memory'
import { decidingOn } from '../path-patterns'
import { buildProductionContext, productionSignals } from '../production'
import { standingOf, suppressedFindings } from '../settle'
import { planReading } from './plan'
import { remarksOf } from './remarks'
import type { PullRequestReading, ReadInput, ReadingPlan } from './types'
import { shownFiles, threadsNow, warnWithout } from './utils'

const logger = createLogger('whiskers-review')

/** Why the reviewer is not shown all of the pull request. */
function noteOn({ delta, again, tookBack, plan }: ReadingPlan): string {
  if (!delta) return ''
  const isAny = again.length > 0
  return [
    again.length < shownFiles(plan).length && buildDeltaNote(delta.from, isAny),
    isAny && buildRereadNote(delta.from, again, tookBack),
  ]
    .filter(Boolean)
    .join('\n\n')
}

/** Gathers what the pull request, the team and production say, and plans what to read of it. */
export async function readPullRequest(input: ReadInput): Promise<PullRequestReading> {
  const { ref, head, review, options, chunkChars } = input
  const { unreviewedPaths } = options
  const slug = `${ref.owner}/${ref.repo}`
  const [{ diff, change }, conversation, stored, reviewCount, decisions] = await Promise.all([
    fetchChange(ref, head),
    fetchPrConversation(ref).catch(
      warnWithout('conversation', { verdicts: [], discussion: [], inline: [], isUnread: true }),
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
    head,
    diff,
    change,
    previous,
    options,
    chunkChars,
  })
  const { delta, plan } = reading
  const suppressions = decisions.suppressions ?? []

  const changedFiles = [...commentableLines(diff).keys()]
  // Read at the base branch: the PR's own CLAUDE.md must not rewrite the rules it is judged by.
  const [conventionFiles, notes, issues] = await Promise.all([
    fetchConventions(ref, head.baseSha, changedFiles).catch(warnWithout('conventions', null)),
    fetchMemory(slug, head.title, changedFiles),
    getRepositoryIssues(slug).catch(warnWithout('production errors', [])),
  ])
  const liveErrors = productionSignals(issues, changedFiles)
  const production = buildProductionContext(liveErrors)
  const memory = buildMemoryContext(memoryForFiles(notes ?? [], changedFiles))
  const conventions = buildConventionsContext(conventionFiles ?? [], changedFiles)
  const description = buildDescriptionContext(head.title, head.body, changedFiles)
  if (plan.chunks.length > 0) markMemoryUsed(memory.noteIds)

  const standing = standingOf({
    threads: decisions.threads,
    rows: previous?.findings ?? [],
    history,
    suppressed: suppressedFindings(suppressions),
  })
  const progress = buildPrContext({
    reviewCount,
    previous: previous && {
      headSha: previous.review.headSha,
      verdict: previous.review.verdict,
      findings: previous.findings.filter(standing.isOpen),
    },
    conversation,
    suppressions,
    threads: decisions.threads
      ? threadsNow(standing.threads, { ...reading, history, previous })
      : [],
    changedFiles,
    isReread: reading.again.length > 0,
    botHandle: whiskersEnvConfig.github.botHandle,
  })
  const context = [
    memory.text,
    conventions.text,
    production.text,
    description.text,
    buildFileManifest(diff),
    noteOn(reading),
    progress.text,
  ]
    .filter(Boolean)
    .join('\n\n')
  const remarks = remarksOf({
    isMemoryUnread: notes === null,
    liveErrors: production.left,
    conventions: conventionFiles && conventions.left,
    isDescriptionCut: description.isCut,
    conversation: { ...progress.left, isUnread: conversation.isUnread ?? false },
    leftOut: reading.leftOut,
    leftOutBy: decidingOn(filesIn(diff), unreviewedPaths),
    takenForOutput: changedFiles.filter((file) => isTakenForOutput(file, unreviewedPaths)),
  })
  if (context) {
    logger.info(
      {
        ...ref,
        contextChars: context.length,
        memoryNotes: memory.noteIds.length,
        memorySkipped: memory.skippedIds,
        liveErrors: liveErrors.length,
        conventions: conventionFiles?.map((file) => file.path),
        remarks,
        delta: delta?.from ?? null,
      },
      'review has context',
    )
  }
  return {
    ...reading,
    diff,
    context,
    history,
    previous,
    decisions,
    memory,
    remarks,
    unreviewedPaths,
  }
}
