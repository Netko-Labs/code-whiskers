import { useState } from 'react'
import { DataList } from '@/components/shared/data-list'
import { Section } from '@/components/shared/page'
import { firstShown, ShowMore } from '../../../shared/show-more'
import { FindingRow } from './finding-row'
import type { FindingRowsProps } from './lib'

/** Findings under one heading, a line each until one is opened. */
export function FindingRows({
  title,
  description,
  words,
  entries,
  slug,
  limit = entries.length,
  onToggle,
}: FindingRowsProps) {
  const [isWhole, setWhole] = useState(false)
  if (entries.length === 0) return null
  const shown = isWhole ? entries : entries.slice(0, firstShown(entries.length, limit))

  return (
    <Section
      title={title}
      description={description}
      actions={<span className="text-2xs text-muted-foreground tabular-nums">{words}</span>}
    >
      <DataList label={title} isInset isAnimated={false}>
        {shown.map((entry) => (
          <FindingRow key={entry.finding.id} entry={entry} slug={slug} onToggle={onToggle} />
        ))}
      </DataList>
      <ShowMore count={entries.length - shown.length} what="more" onShow={() => setWhole(true)} />
    </Section>
  )
}
