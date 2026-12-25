import type { ReviewContract } from '@code-whiskers/whiskers-domain'
import { asCode } from '../../shared/words'
import { buildCheckOutput } from '../check-run'
import { unreadNextStep } from '../coverage'
import type { PrRef } from '../github'
import { BOT_NAME } from '../render'
import type { CheckCompletion, PostedVerdict } from '../types'
import type { Recomputed, WeighedRound } from './types'

const FROM_NO_REVIEW = `<sub>${BOT_NAME} · no new review</sub>`

function counted(blockers: number): string {
  return `${blockers} ${blockers === 1 ? 'blocker' : 'blockers'}`
}

/** The review's own check, over again with what is open now. Its findings have their threads. */
export function weighedCompletion(
  { owner, repo }: PrRef,
  { report, contract }: WeighedRound,
): CheckCompletion {
  const output = buildCheckOutput(report, { owner, repo, headSha: contract.head }, contract)
  return {
    conclusion: contract.verdict === 'mergeable' ? 'success' : 'failure',
    output: {
      ...output,
      summary: `Round ${contract.round}, counting what was answered, dismissed, withdrawn or opened again since. The change was not reviewed again.\n\n${output.summary}`,
      annotations: [],
    },
  }
}

/** What the bot says beside a verdict it changed without a new review. */
export function restatement({ round, blockers }: ReviewContract): string {
  const said =
    blockers.length === 0
      ? [`**Approved** · every blocker of round ${round} was answered, dismissed or withdrawn.`]
      : [
          `**Changes requested** · ${counted(blockers.length)} open.`,
          blockers
            .map(({ title, file, thread }) =>
              thread ? `- [${title}](${thread})` : `- ${title} (${asCode(file)})`,
            )
            .join('\n'),
        ]
  return [...said, FROM_NO_REVIEW].join('\n\n')
}

/** What the bot says beside a verdict it gives a second time, word for word the one GitHub ignores. */
export function repetition(verdict: Exclude<PostedVerdict, 'comment'>): string {
  const said = verdict === 'approve' ? 'Approved' : 'Changes requested'
  return `**${said}** · the same verdict as above. GitHub does not count one from before a pull request joined its stack.\n\n${FROM_NO_REVIEW}`
}

/** What a decision left standing, for the person who made it; '' when that is not known. */
export function whatIsLeft(recomputed: Recomputed): string {
  const { state } = recomputed
  if (state === 'running') return 'The review under way counts it.'
  if (state === 'moved' || state === 'replaced') return 'The next review counts it.'
  if (!('contract' in recomputed)) return ''
  const { verdict, blockers, incomplete } = recomputed.contract
  if (verdict === 'mergeable') return 'Nothing blocks this pull request.'
  if (blockers.length > 0) return `${counted(blockers.length)} still open.`
  return incomplete
    ? `No blocker is open, but part of the change was not read: ${unreadNextStep(incomplete)}.`
    : ''
}
