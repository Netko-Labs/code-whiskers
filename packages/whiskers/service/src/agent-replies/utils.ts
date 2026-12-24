import {
  locationLink,
  type PastRuling,
  type PrRef,
  type Ruled,
  renderRulingMarker,
  splitHidden,
} from '../review'
import {
  ALREADY_RULED,
  MAX_FAILED_RULINGS,
  NO_MORE_TRIES,
  OPENED_AGAIN,
  UNPROVEN,
  WHAT_IS_LEFT,
} from './constants'
import type { AgentRequest } from './types'

/**
 * Why an open finding gets no further check now, or null when it may have one: a round has one,
 * and whoever opened a withdrawn finding again has the last word.
 */
export function whyNotChecked(rulings: PastRuling[], round: number): string | null {
  if (rulings.some(({ outcome }) => outcome === 'withdrawn')) return OPENED_AGAIN
  const now = rulings.filter((ruling) => ruling.round === round)
  if (now.some(({ outcome }) => outcome === 'stands')) {
    return ALREADY_RULED.replace('{round}', String(round))
  }
  return now.length >= MAX_FAILED_RULINGS ? NO_MORE_TRIES.replace('{round}', String(round)) : null
}

/** The bot's answer on the thread. Its hidden mark is how the next objection knows of it. */
export function renderRuling(
  { owner, repo }: PrRef,
  { agent, round }: Pick<AgentRequest, 'agent' | 'round'>,
  ruled: Ruled,
): string {
  if (ruled.outcome === 'unproven') {
    return `${UNPROVEN}${renderRulingMarker({ outcome: 'failed', round })}`
  }
  const reason = splitHidden(ruled.reason).said
  const checked = `Checked against the code after ${agent} disagreed.`
  const said =
    ruled.outcome === 'withdrawn'
      ? [
          `**Withdrawn.** ${reason}`,
          `Shown by ${locationLink(ruled.proof, { owner, repo, headSha: ruled.proof.headSha })}.`,
          `<sub>${checked} Open this conversation again to bring the finding back.</sub>`,
        ]
      : [`**Stands.** ${reason}`, `<sub>${checked} ${WHAT_IS_LEFT}</sub>`]
  return `${said.join('\n\n')}${renderRulingMarker({ outcome: ruled.outcome, round })}`
}
