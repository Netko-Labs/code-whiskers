import type { LetGo } from '../recheck'
import type { PastRuling, ProvenLine } from '../ruling'
import type { ReviewCommit } from '../types'
import { BOT_NAME, FIXED_MARKER, LEFT_OPEN_MARKER } from './constants'
import { locationLink } from './utils'

const NOT_CLOSED = `<sub>GitHub did not let ${BOT_NAME} resolve this conversation. It blocks nothing any more.</sub>`

export function renderRulingMarker({ outcome, round }: PastRuling): string {
  return `\n\n<!-- whiskers-ruling ${outcome} round=${round} -->`
}

function shownBy(proof: ProvenLine | null, { owner, repo }: ReviewCommit): string {
  return proof ? `Shown by ${locationLink(proof, { owner, repo, headSha: proof.headSha })}.` : ''
}

const paragraphs = (parts: string[]) => parts.filter(Boolean).join('\n\n')

/**
 * What the bot says as it lets go of a blocker. The mark hidden in it says whether GitHub closed the
 * conversation: that of a closed one, on one that is open, reads as if somebody had opened it again.
 */
export function renderLetGo(
  { outcome, reason, proof }: LetGo,
  target: ReviewCommit,
  { round, isClosed }: { round: number; isClosed: boolean },
): string {
  const isFixed = outcome === 'fixed'
  const lead = isFixed ? `Fixed in ${target.headSha.slice(0, 7)}.` : '**Withdrawn.**'
  const again = '<sub>Open this conversation again to bring the finding back.</sub>'
  const closed = isFixed ? `\n\n${FIXED_MARKER}` : renderRulingMarker({ outcome, round })
  const said = paragraphs([
    `${lead} ${reason}`.trim(),
    shownBy(proof, target),
    isClosed ? again : NOT_CLOSED,
  ])
  return `${said}${isClosed ? closed : `\n\n${LEFT_OPEN_MARKER}`}`
}

/** The answer to a coding agent whose claim about a blocker the code does not bear out. */
export function renderStillOpen(
  { agent, kind }: { agent: string; kind: 'fixed' | 'disagree' },
  { headSha }: ReviewCommit,
  told: PastRuling & { reason: string },
): string {
  const sha = headSha.slice(0, 7)
  const [lead, claim] =
    kind === 'fixed' ? ['**Still open.**', 'said that it is fixed'] : ['**Stands.**', 'disagreed']
  const said =
    told.outcome === 'failed'
      ? `**Not settled.** The check of ${sha} came to nothing: ${told.reason}. The finding stays open, and the next review checks it again.`
      : `${lead} ${told.reason}\n\n<sub>Checked against the code of ${sha} after ${agent} ${claim}.</sub>`
  return `${said}${renderRulingMarker(told)}`
}
