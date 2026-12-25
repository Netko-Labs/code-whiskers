import { DataList } from '@/components/shared/data-list'
import { Section } from '@/components/shared/page'
import { CodeText } from '@/components/shared/prose'
import { countOf } from '@/components/shared/stats'
import { fixHint } from '../../../shared/console-ui'
import { groupByFile, isBlocking, isOver } from '../../shared/review-model'
import { basisNote, blockersTitle, type FindingsPartProps, isCurrent, useKeptOrder } from '../lib'
import { FileFindings } from './file-findings'

/** What holds the merge, by file, the worst first; or what was left when it was over, or then. */
export function ToFix({ thread, onToggle }: FindingsPartProps) {
  const blockers = thread.entries.filter(
    ({ status, finding }) => status === 'open' && isBlocking(finding.severity),
  )
  const files = useKeptOrder(groupByFile(blockers))
  if (blockers.length === 0) return null
  const title = blockersTitle(thread)
  const note = basisNote(thread)
  const isWork = isCurrent(thread) && !isOver(thread.facts)

  return (
    <Section
      title={title}
      description={note && <CodeText>{note}</CodeText>}
      actions={
        <span className="text-2xs text-muted-foreground tabular-nums">
          {countOf(blockers.length, 'finding')}
        </span>
      }
    >
      <DataList label={title} isInset isAnimated={false} className="gap-8 pt-1">
        {files.map(({ file, findings }) => (
          <FileFindings
            key={file}
            file={file}
            entries={findings}
            thread={thread}
            onToggle={onToggle}
          />
        ))}
      </DataList>
      {isWork && <p className="m-0 text-2xs text-faint">{fixHint(thread.botHandle)}.</p>}
    </Section>
  )
}
