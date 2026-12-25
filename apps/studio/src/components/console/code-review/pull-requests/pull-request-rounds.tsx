import { countOf } from '@/components/shared/stats'
import { StateRing } from '@/components/shared/status'
import { roundRing } from '../../shared/ring-state'
import type { PullRequestRoundsProps } from './lib'

/** A ring per round, the last five: how each one ended. The color is left to the ring in front. */
export function PullRequestRounds({ pull }: PullRequestRoundsProps) {
  const last = pull.rounds.at(-1)
  if (!last) return null
  const rounds = pull.rounds.map(({ round, verdict }) => ({
    round,
    ring: roundRing({ status: 'completed', verdict: null, loopVerdict: verdict }, true),
  }))

  return (
    <span
      role="img"
      aria-label={countOf(last.round, 'round')}
      title={rounds.map(({ round, ring }) => `Round ${round}: ${ring.label}`).join('\n')}
      className="flex items-center gap-1"
    >
      {rounds.map(({ round, ring }) => (
        <StateRing key={round} {...ring} label={undefined} size="sm" />
      ))}
    </span>
  )
}
