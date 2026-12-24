import type { FactGridProps } from '../lib'
import { FactGroup } from './fact-group'

/** Groups of any height packed into the columns there is room for. */
export function FactGrid({ groups, children }: FactGridProps) {
  return (
    <div className="gap-x-10 *:mb-5 *:break-inside-avoid @2xl:columns-2">
      {groups.map((group) => (
        <FactGroup key={group.key} group={group} />
      ))}
      {children}
    </div>
  )
}
