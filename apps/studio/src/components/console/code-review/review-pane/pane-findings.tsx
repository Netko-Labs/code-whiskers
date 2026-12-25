import { useState } from 'react'
import { DataList } from '@/components/shared/data-list'
import { Section } from '@/components/shared/page'
import { countOf } from '@/components/shared/stats'
import { firstShown, ShowMore } from '../../shared/show-more'
import { FindingRow } from '../shared/finding-ui'
import { bySeverity } from '../shared/review-model'
import { useFindingToggle } from '../shared/review-thread'
import { PANE_FINDINGS, type PaneFindingsProps } from './lib'

/** What is still open, the worst first; each opens in place. */
export function PaneFindings({ thread }: PaneFindingsProps) {
  const [isWhole, setWhole] = useState(false)
  const onToggle = useFindingToggle(thread.slug)
  const open = thread.entries.filter(({ status }) => status === 'open').sort(bySeverity)
  if (open.length === 0) return null
  const shown = isWhole ? open : open.slice(0, firstShown(open.length, PANE_FINDINGS))

  return (
    <Section
      title="Open findings"
      actions={
        <span className="text-2xs text-muted-foreground tabular-nums">
          {countOf(open.length, 'finding')}
        </span>
      }
    >
      <DataList label="Open findings" isInset isAnimated={false}>
        {shown.map((entry) => (
          <FindingRow key={entry.finding.id} entry={entry} slug={thread.slug} onToggle={onToggle} />
        ))}
      </DataList>
      <ShowMore count={open.length - shown.length} what="more" onShow={() => setWhole(true)} />
    </Section>
  )
}
