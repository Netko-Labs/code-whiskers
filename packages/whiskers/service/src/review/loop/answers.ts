import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { AnsweredFinding, Finding } from '@code-whiskers/whiskers-domain'
import type { PrRef } from '../github'
import { answerOn, isRowOf } from '../settle'
import type { PriorThread } from '../types'
import { findingOfRow } from './rows'

/** Findings as they stand, each with its id, its conversation and the answer it has there. */
export function withAnswers(
  rows: Finding[],
  threads: PriorThread[],
  ref: PrRef,
  round: number,
): AnsweredFinding[] {
  const { botHandle } = whiskersEnvConfig.github
  const at = new Date()
  return rows.map((row) => {
    const { fingerprint, sinceRound } = findingOfRow(row, ref, round)
    const thread = threads.find((one) => !one.isFixed && isRowOf(row, one))
    return {
      ...row,
      fingerprint,
      sinceRound,
      threadUrl: row.threadUrl ?? thread?.url ?? null,
      answer: { ...answerOn(thread, botHandle), at },
    }
  })
}

/**
 * Whether a review has yet to keep this answer: it has none, or somebody else's. Where GitHub names
 * nobody any more, whoever answered still did.
 */
export function isNews({ fingerprint, answer }: AnsweredFinding, kept: AnsweredFinding[]): boolean {
  const before = kept.find((finding) => finding.fingerprint === fingerprint)?.answer
  return !before || (answer.by !== null && (answer.by !== before.by || answer.how !== before.how))
}

/** An answer from before a review ended, for that one to keep: the round before still has its row. */
export const answeredBefore =
  (reviewId: string) =>
  (finding: AnsweredFinding): AnsweredFinding => ({ ...finding, id: crypto.randomUUID(), reviewId })
