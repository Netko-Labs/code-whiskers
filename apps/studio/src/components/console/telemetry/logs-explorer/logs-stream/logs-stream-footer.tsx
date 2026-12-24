import { DataListFooter } from '@/components/shared/data-list'
import { countOf, formatInteger } from '@/components/shared/stats'
import { matchingLines, useLogVolume } from '../lib'
import type { LogsStreamFooterProps } from './lib'

export function LogsStreamFooter({ shown, older, explorer }: LogsStreamFooterProps) {
  const { data: volume } = useLogVolume(explorer)
  const total = volume ? matchingLines(volume.buckets, explorer.search.levels) : 0
  const count =
    older.hasMore && total > shown
      ? `${formatInteger(shown)} of ${countOf(total, 'line')}`
      : countOf(shown, 'line')

  return (
    <DataListFooter
      more={
        (older.hasMore || older.isError) && {
          noun: 'lines',
          label: 'Load older lines',
          isLoading: older.isLoading,
          isError: older.isError,
          onMore: older.load,
        }
      }
    >
      {count}, newest first
    </DataListFooter>
  )
}
