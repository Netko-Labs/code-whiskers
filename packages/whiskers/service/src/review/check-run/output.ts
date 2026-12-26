import type { ReviewContract } from '@code-whiskers/whiskers-domain'
import { plural } from '../../shared/words'
import type { CheckOutput, PrRef } from '../github'
import {
  incompleteNote,
  LOOP_HEADLINE,
  pausedNote,
  type ReviewReport,
  renderAnnotation,
  renderContractText,
  renderLoopLine,
  renderReviewBody,
  runAgainHint,
  stillMissingNote,
} from '../render'
import type { CheckCompletion, CheckResult, ReviewCommit } from '../types'
import { ANNOTATION_LEVEL, MAX_ANNOTATIONS } from './constants'

/**
 * The check-run face of a review: loop verdict headline, the review body, findings as annotations,
 * and the verdict contract as JSON in `text` for a coding agent.
 */
export function buildCheckOutput(
  report: ReviewReport,
  target: ReviewCommit,
  contract: ReviewContract,
): CheckOutput {
  const { review } = report
  const counts = review.findings.reduce<Record<string, number>>((acc, f) => {
    acc[f.severity] = (acc[f.severity] ?? 0) + 1
    return acc
  }, {})
  const breakdown = ['critical', 'high', 'medium', 'low']
    .filter((s) => counts[s])
    .map((s) => `${counts[s]} ${s}`)
    .join(', ')
  const headline = `${LOOP_HEADLINE[contract.verdict]} — round ${contract.round}`
  const gap = incompleteNote(contract.incomplete)
  const again = report.again ? `, with ${plural(report.again, 'file')} read again` : ''
  const origin = report.sameAs && `the same change as ${report.sameAs}${again}`
  return {
    title: [headline, gap, breakdown || 'no findings', origin].filter(Boolean).join(' · '),
    summary: [
      renderLoopLine(contract),
      stillMissingNote(contract.blockers),
      renderReviewBody(report, target),
    ]
      .filter(Boolean)
      .join('\n\n'),
    text: renderContractText(contract),
    annotations: review.findings
      .filter((f) => f.line !== null)
      .slice(0, MAX_ANNOTATIONS)
      .map((f) => ({
        path: f.file,
        // SAFETY: filter above guarantees line is non-null
        start_line: f.line as number,
        end_line: f.line as number,
        annotation_level: ANNOTATION_LEVEL[f.severity],
        message: renderAnnotation(f).slice(0, 4_000),
      })),
  }
}

/**
 * `mergeable` -> green check, every other verdict -> red check. A review that broke has no verdict:
 * GitHub counts `neutral` as passed, so a required check would let auto-merge through unreviewed;
 * `action_required` holds the merge and says there is something for a person to do. Who pauses
 * reviews has decided that nothing waits for one.
 */
export function completionOf(ref: PrRef, headSha: string, result: CheckResult): CheckCompletion {
  if ('report' in result) {
    const { report, contract } = result
    return {
      conclusion: contract.verdict === 'mergeable' ? 'success' : 'failure',
      output: buildCheckOutput(report, { owner: ref.owner, repo: ref.repo, headSha }, contract),
    }
  }
  if ('isPaused' in result) {
    const summary = pausedNote(result.isCleared)
    return {
      conclusion: 'neutral',
      output: { title: 'Reviews are paused', summary, annotations: [] },
    }
  }
  if ('stopped' in result) {
    return {
      conclusion: 'cancelled',
      output: { title: 'Not reviewed', summary: result.stopped, annotations: [] },
    }
  }
  return {
    conclusion: 'action_required',
    output: {
      title: 'Review failed, not a verdict',
      summary: `${result.error.slice(0, 1000)}\n\n${runAgainHint()}`,
      annotations: [],
    },
  }
}
