import { countOf } from '@/components/shared/stats'
import { loopRing } from '../../../../shared/ring-state'
import type { LoopFacts } from '../../review-model'
import type { GaugeSpec } from './types'

/** With everything fixed and no verdict yet the stroke still has its gap: only the verdict closes it. */
const NOT_YET = 0.9

/** Findings that held the merge and no longer do, of all that did, over every round. */
export function gaugeOf(facts: LoopFacts): GaugeSpec {
  const { standing, toFix, raised } = facts
  const { tone, label } = loopRing(facts)
  const isClosed = standing === 'mergeable' || (standing === 'merged' && toFix === 0)
  const settled = raised - toFix
  return {
    value: isClosed ? 1 : raised > 0 ? Math.min(settled / raised, NOT_YET) : 0,
    tone,
    label: raised > 0 ? `${label}: ${settled} of ${countOf(raised, 'finding')} settled` : label,
    isClosed,
    figure: raised > 0 ? `${settled}/${raised}` : null,
  }
}
