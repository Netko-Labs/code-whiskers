import { Section } from '@/components/shared/page'
import { CodeText } from '@/components/shared/prose'
import { countOf } from '@/components/shared/stats'
import { FIX_HINT } from '../../../shared/console-ui'
import { groupByFile, isBlocking, isOver } from '../../shared/review-model'
import { basisNote, blockersTitle, type FindingsPartProps, isCurrent } from '../lib'
import { FileFindings } from './file-findings'

/** What holds the merge, by file, the worst first; or what was left when it was over, or then. */
export function ToFix({ thread, onToggle }: FindingsPartProps) {
  const blockers = thread.entries.filter(
    ({ status, finding }) => status === 'open' && isBlocking(finding.severity),
  )
  if (blockers.length === 0) return null
  const note = basisNote(thread)
  const isWork = isCurrent(thread) && !isOver(thread.facts)

  return (
    <Section
      title={blockersTitle(thread)}
      description={note && <CodeText>{note}</CodeText>}
      actions={
        <span className="text-2xs text-muted-foreground tabular-nums">
          {countOf(blockers.length, 'finding')}
        </span>
      }
    >
      <div className="flex flex-col gap-6 pt-1">
        {groupByFile(blockers).map(({ file, findings }) => (
          <FileFindings
            key={file}
            file={file}
            entries={findings}
            thread={thread}
            onToggle={onToggle}
          />
        ))}
      </div>
      {isWork && <p className="m-0 text-2xs text-faint">{FIX_HINT}.</p>}
    </Section>
  )
}
