import { IconCheck } from '@tabler/icons-react'
import { EnsoGauge, StateRing } from '@/components/shared/status'
import { loopRing } from '../../../shared/ring-state'
import { gaugeOf, type LoopGaugeProps } from './lib'

/**
 * How far round a pull request is: the stroke closes once it is ready to merge. While nothing ever
 * held the merge there is no way to measure, and the plain ring says how it stands, unless a ring
 * beside it does already.
 */
export function LoopGauge({ facts, size, isMeasureOnly = false }: LoopGaugeProps) {
  const { value, tone, label, isClosed, figure } = gaugeOf(facts)
  if (!isClosed && figure === null) {
    return isMeasureOnly ? null : <StateRing {...loopRing(facts)} size="lg" />
  }

  return (
    <EnsoGauge value={value} tone={tone} label={label} size={size}>
      {isClosed ? <IconCheck aria-hidden className="size-5" stroke={2} /> : figure}
    </EnsoGauge>
  )
}
