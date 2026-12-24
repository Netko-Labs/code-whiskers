import type { FactGroupProps } from '../lib'
import { FactRows } from './fact-rows'

export function FactGroup({ group }: FactGroupProps) {
  return (
    <div>
      <h3 className="m-0 border-rule-soft border-b pb-1.5 font-medium text-2xs text-muted-foreground">
        {group.title}
      </h3>
      <FactRows facts={group.facts} />
    </div>
  )
}
