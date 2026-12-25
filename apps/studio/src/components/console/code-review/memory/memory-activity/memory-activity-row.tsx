import { Button } from '@code-whiskers/ui/components/button'
import { DataRow, DataRowMeta, DataRowNote, DataRowTrail } from '@/components/shared/data-list'
import { CodeText } from '@/components/shared/prose'
import { onFirstClick } from '@/shared/dom-events'
import { formatAge, formatAgo, formatDateTime } from '@/shared/format-date'
import { type ActivityRowProps, changesOf, describeActivity, wherePhraseOf } from '../lib'

export function MemoryActivityRow(props: ActivityRowProps) {
  const { entry, repositoryName, isUndoable, isUndoing, onUndo } = props
  const { before, after } = entry
  const text = (after ?? before)?.body
  const isReworded = before !== null && after !== null && before.body !== after.body
  const textId = `change-${entry.id}`

  return (
    <DataRow density="auto">
      <div id={textId} className="wrap-anywhere flex min-w-0 flex-1 flex-col">
        <p className="m-0 text-pretty text-foreground text-ui leading-5">
          {describeActivity(entry)}{' '}
          <span className="inline-block text-2xs text-muted-foreground">
            {wherePhraseOf(entry, repositoryName)}
            <span className="@min-2xl/list:hidden">, {formatAgo(entry.createdAt)}</span>
          </span>
        </p>
        {isReworded && (
          <del className="text-pretty text-2xs text-faint">
            <CodeText>{before.body}</CodeText>
          </del>
        )}
        {text && (
          <p className="m-0 text-pretty text-2xs text-muted-foreground">
            <CodeText>{text}</CodeText>
          </p>
        )}
        {changesOf(entry, repositoryName).map(({ label, from, to }) => (
          <p key={label} className="m-0 text-2xs text-muted-foreground">
            {label}:{' '}
            <del className="text-faint">
              <CodeText>{from}</CodeText>
            </del>
            <span className="sr-only"> is now</span>{' '}
            <ins className="text-foreground no-underline">
              <CodeText>{to}</CodeText>
            </ins>
          </p>
        ))}
      </div>
      <DataRowTrail>
        {isUndoable ? (
          <Button
            size="xs"
            variant="outline"
            aria-describedby={textId}
            disabled={isUndoing}
            onClick={onFirstClick(onUndo)}
          >
            Undo
          </Button>
        ) : (
          entry.undoneAt && <DataRowNote>Undone</DataRowNote>
        )}
        <DataRowMeta isOptional className="w-9 text-right">
          <time dateTime={entry.createdAt.toISOString()} title={formatDateTime(entry.createdAt)}>
            {formatAge(entry.createdAt)}
          </time>
        </DataRowMeta>
      </DataRowTrail>
    </DataRow>
  )
}
