import { matchingLines, useLogVolume } from '../lib'
import { type PatternsFooterProps, patternsNote } from './lib'

export function PatternsFooter({ count, explorer }: PatternsFooterProps) {
  const { data: volume } = useLogVolume(explorer)
  const lines = volume && matchingLines(volume.buckets, explorer.search.levels)

  return (
    <p className="m-0 flex min-h-12 items-center px-gutter py-2.5 text-2xs text-muted-foreground tabular-nums">
      {patternsNote(count, lines)}
    </p>
  )
}
