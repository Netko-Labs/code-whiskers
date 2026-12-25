import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import { getPreviousReview, getReview } from '../../queries'
import { coverageOf, isWhole } from '../coverage'
import type { PrRef } from '../github'
import { findingOfRow, loopVerdict } from '../loop'
import { REASON_LOST, type Ruling } from '../recheck'
import { reviewVerdict } from '../settle'
import { storedReport } from '../stored-report'
import { fetchBotThreads } from '../threads'
import type { PipelineResult } from './types'
import { warnWithout } from './utils'

/** What a stored round made of a blocker; undefined for a finding it had nothing to say about. */
function storedRuling(id: string, review: Review, rows: Finding[]): Ruling | undefined {
  const { fixedSinceLastRound, withdrawnSinceLastRound } = review
  const letGo = { reason: REASON_LOST, proof: null }
  if (fixedSinceLastRound.includes(id)) return { outcome: 'fixed', ...letGo }
  if (withdrawnSinceLastRound.includes(id)) return { outcome: 'withdrawn', ...letGo }
  const row = rows.find(({ fingerprint }) => fingerprint === id)
  if (!row) return undefined
  const { recheck, recheckReason } = row
  return recheck && recheckReason
    ? { outcome: recheck, reason: recheckReason }
    : { outcome: 'raised' }
}

/** The round a worker that is gone had weighed and stored, for another one to tell. */
export async function storedRound(ref: PrRef, review: Review): Promise<PipelineResult> {
  const { owner, repo, prNumber } = ref
  const [stored, previous, threads] = await Promise.all([
    getReview(review.id),
    getPreviousReview(owner, repo, prNumber, review.createdAt),
    fetchBotThreads(ref, whiskersEnvConfig.github.botHandle).catch(
      warnWithout('review threads', []),
    ),
  ])
  const rows = stored?.findings ?? []
  const round = review.round ?? 1
  const findings = rows.map((row) => findingOfRow(row, ref, round))
  const isComplete = isWhole(coverageOf(review))
  const report = storedReport(review, reviewVerdict(findings, isComplete), findings)
  const earlier = new Set(previous?.findings.map(({ fingerprint }) => fingerprint))
  // One found again keeps its conversation, also when the review before this one did not find it.
  const fresh = findings.filter((f) => !f.threadUrl && !earlier.has(f.fingerprint))
  const news = new Set(fresh.map(({ fingerprint }) => fingerprint))
  return {
    report,
    merged: report.review,
    deltaFrom: review.deltaFrom,
    loop: {
      round,
      verdict: review.loopVerdict ?? loopVerdict(findings, isComplete),
      humanReason: null,
      fresh,
      findings,
      ruled: threads.flatMap((thread) => {
        const id = thread.fingerprint
        const ruling = id && !news.has(id) && storedRuling(id, review, rows)
        return ruling ? [{ thread, ruling }] : []
      }),
      fixedFingerprints: review.fixedSinceLastRound,
      withdrawnFingerprints: review.withdrawnSinceLastRound,
    },
    memoryApplied: review.memoryApplied,
    memorySkipped: review.memorySkipped,
    previous,
    answered: stored?.answered ?? [],
    settledCount: 0,
    diff: null,
    readChange: review.readChange,
  }
}
