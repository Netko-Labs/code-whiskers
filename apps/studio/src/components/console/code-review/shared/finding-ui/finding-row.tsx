import { useState } from 'react'
import {
  DataRow,
  DataRowChevron,
  DataRowDetail,
  DataRowLead,
  DataRowNote,
} from '@/components/shared/data-list'
import { CodeText } from '@/components/shared/prose'
import { StateRing } from '@/components/shared/status'
import { FilePath } from '../../../shared/file-path'
import { findingRing } from '../../../shared/ring-state'
import { FindingBody } from './finding-body'
import { FindingDecision } from './finding-decision'
import { FindingFacts } from './finding-facts'
import type { FindingRowProps } from './lib'

/** What and where, both whole; the rest is one press away and then the same as in a card. */
export function FindingRow({ entry, slug, note, onToggle }: FindingRowProps) {
  const [isOpen, setOpen] = useState(false)
  const { finding, status } = entry

  return (
    <DataRow
      density="auto"
      render={
        <button type="button" aria-expanded={isOpen} onClick={() => setOpen((open) => !open)} />
      }
      detail={
        isOpen && (
          <DataRowDetail>
            <span className="flex items-center justify-between gap-3">
              <FindingFacts entry={entry} slug={slug} />
              <FindingDecision entry={entry} onToggle={onToggle} />
            </span>
            <FindingBody entry={entry} />
          </DataRowDetail>
        )
      }
    >
      <DataRowLead>
        <StateRing {...findingRing({ severity: finding.severity, status })} />
      </DataRowLead>
      <span className="flex min-w-0 flex-1 flex-col">
        <CodeText className="text-pretty font-medium">{finding.title}</CodeText>
        <FilePath file={finding.file} line={finding.line} />
        {note && (
          <span className="line-clamp-2 text-2xs text-muted-foreground @min-md/list:hidden">
            {note}
          </span>
        )}
      </span>
      {note && <DataRowNote className="max-w-1/2 truncate @max-md/list:hidden">{note}</DataRowNote>}
      <DataRowChevron isOpen={isOpen} />
    </DataRow>
  )
}
