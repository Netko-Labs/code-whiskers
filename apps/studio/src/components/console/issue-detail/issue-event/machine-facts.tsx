import type { MachineFactsProps } from '../lib'
import { MachineRow } from './machine-row'

/** Rarely the cause and always long, so a part opens only when somebody wants it. */
export function MachineFacts({ groups }: MachineFactsProps) {
  return (
    <div>
      <h3 className="m-0 border-rule-soft border-b pb-1.5 font-medium text-2xs text-muted-foreground">
        Where it ran
      </h3>
      <div className="flex flex-col pt-1.5">
        {groups.map((group) => (
          <MachineRow key={group.key} group={group} />
        ))}
      </div>
    </div>
  )
}
