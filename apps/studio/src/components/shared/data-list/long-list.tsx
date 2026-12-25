import { countOf, formatInteger, nounFor } from '@/components/shared/stats'
import { DataList } from './data-list'
import { DataListFooter } from './data-list-footer'
import { firstRows, type LongListProps, useStretch } from './lib'

/** A list that comes whole and has no end of its own: drawn a stretch at a time. */
export function LongList<Group, Row>({
  groups,
  rowsOf,
  noun,
  many,
  footer,
  children,
  ...list
}: LongListProps<Group, Row>) {
  const total = groups.reduce((sum, group) => sum + rowsOf(group).length, 0)
  const { limit, hasMore, showMore } = useStretch(total)

  return (
    <>
      <DataList {...list}>
        {firstRows(groups, rowsOf, limit).map(({ group, rows }) => children(group, rows))}
      </DataList>
      {(hasMore || footer) && (
        <DataListFooter more={hasMore && { noun: nounFor(2, noun, many), onMore: showMore }}>
          {hasMore ? `${formatInteger(limit)} of ${countOf(total, noun, many)}` : footer}
        </DataListFooter>
      )}
    </>
  )
}
