import { DataList } from '@/components/shared/data-list'
import { FiringRow } from './firing-row'
import type { FiringListProps } from './lib'

export function FiringList({
  firings,
  label = 'Alert activity',
  isRuleShown = false,
  isInset = false,
}: FiringListProps) {
  return (
    <DataList label={label} isInset={isInset} isDivided={!isInset}>
      {firings.map((firing) => (
        <FiringRow key={firing.id} firing={firing} isRuleShown={isRuleShown} />
      ))}
    </DataList>
  )
}
