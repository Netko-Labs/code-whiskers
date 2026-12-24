import { cn } from '@code-whiskers/ui/lib/utils'
import { ROW_CONTROL } from '@/components/shared/data-list'
import { formatAgo, formatDateTime } from '@/shared/format-date'
import { type NoteEvidenceProps, originOf, readsOf } from './lib'

const WIDE = '@min-2xl/list:flex @min-2xl/list:flex-col @min-2xl/list:gap-1'
const LEAD = '@min-2xl/list:text-ui @min-2xl/list:leading-5'
const DETAIL = '@min-2xl/list:text-faint'
const COMMA = '@min-2xl/list:hidden'

/** Who wrote it or what taught it, and how often it is used: two columns, or one line on a phone. */
export function NoteEvidence({ note }: NoteEvidenceProps) {
  const { who, source } = originOf(note)
  const { count, last } = readsOf(note)

  return (
    <div className="col-start-1 row-start-2 flex flex-wrap gap-x-3 text-2xs text-muted-foreground @min-2xl/list:contents">
      <span className={cn('min-w-0', WIDE)}>
        <span className={cn('wrap-anywhere @min-2xl/list:truncate', LEAD)}>{who}</span>
        <span className={COMMA}>, </span>
        <span className={DETAIL}>
          {source && (
            <>
              from{' '}
              <a
                href={source.href}
                target="_blank"
                rel="noreferrer"
                className={cn(
                  ROW_CONTROL,
                  'focus-ring rounded-sm underline underline-offset-2 hover:text-foreground',
                )}
              >
                {source.label}
              </a>
              ,{' '}
            </>
          )}
          <span title={formatDateTime(note.createdAt)}>{formatAgo(note.createdAt)}</span>
        </span>
      </span>
      <span className={WIDE}>
        <span className={LEAD}>{count}</span>
        {last && (
          <>
            <span className={COMMA}>, </span>
            <span
              className={DETAIL}
              title={note.lastUsedAt ? formatDateTime(note.lastUsedAt) : undefined}
            >
              {last}
            </span>
          </>
        )}
      </span>
    </div>
  )
}
