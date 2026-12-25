import { IconArrowUpRight } from '@tabler/icons-react'
import { DataRow, DataRowLead, DataRowNote } from '@/components/shared/data-list'
import { CodeText } from '@/components/shared/prose'
import { StateRing } from '@/components/shared/status'
import { FilePath } from '../../../shared/file-path'
import { findingRing } from '../../../shared/ring-state'
import type { WaivedRowProps } from '../lib'

/** Its round let go of it, so the whole finding and who answered it are only on GitHub. */
export function WaivedRow({ item }: WaivedRowProps) {
  const { severity, title, file, line, threadUrl } = item
  const note = (
    <span className="inline-flex items-center gap-0.5">
      answered on GitHub
      <IconArrowUpRight aria-hidden className="size-[1.1em] shrink-0" stroke={1.75} />
    </span>
  )

  return (
    <DataRow
      density="auto"
      render={<a href={threadUrl ?? undefined} target="_blank" rel="noreferrer" />}
    >
      <DataRowLead>
        <StateRing {...findingRing({ severity, status: 'answered' })} />
      </DataRowLead>
      <span className="flex min-w-0 flex-1 flex-col">
        <CodeText className="text-pretty font-medium">{title}</CodeText>
        <FilePath file={file} line={line} />
        <span className="@min-md/list:hidden text-2xs text-muted-foreground">{note}</span>
      </span>
      <DataRowNote className="@max-md/list:hidden">{note}</DataRowNote>
    </DataRow>
  )
}
