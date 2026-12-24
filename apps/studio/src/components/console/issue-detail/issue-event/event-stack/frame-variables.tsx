import { type FrameVariablesProps, factsOf } from '../../lib'
import { FactRows } from '../fact-rows'

/** What the names in that frame held when it threw. */
export function FrameVariables({ variables }: FrameVariablesProps) {
  return (
    <div className="animate-enter border-rule-soft border-t px-4 pt-1 pb-2.5">
      <FactRows facts={factsOf(variables)} />
    </div>
  )
}
