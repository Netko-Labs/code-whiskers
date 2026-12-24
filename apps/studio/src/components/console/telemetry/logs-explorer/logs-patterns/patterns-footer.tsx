import { DataListFooter } from '@/components/shared/data-list'
import { matchingLines, useLogVolume } from '../lib'
import { type PatternsFooterProps, patternsNote } from './lib'

export function PatternsFooter({ count, explorer }: PatternsFooterProps) {
  const { data: volume } = useLogVolume(explorer)
  const lines = volume && matchingLines(volume.buckets, explorer.search.levels)

  return <DataListFooter>{patternsNote(count, lines)}</DataListFooter>
}
