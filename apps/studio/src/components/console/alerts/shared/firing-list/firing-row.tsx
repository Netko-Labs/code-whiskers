import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { DataRow, DataRowLead, DataRowMeta, ROW_CONTROL } from '@/components/shared/data-list'
import { CodeText } from '@/components/shared/prose'
import { StateRing, TONE_INK } from '@/components/shared/status'
import { formatAge, formatDateTime } from '@/shared/format-date'
import { firingRing } from '../../../shared/ring-state'
import { FiringAction } from './firing-action'
import { FiringSubject } from './firing-subject'
import { type FiringRowProps, firingNotes, firingTarget, firstLine, ROW_GRID } from './lib'

/** What fired, which rule said so, and who has it; the row opens what fired. */
export function FiringRow({ firing, isRuleShown }: FiringRowProps) {
  const target = firingTarget(firing, typeof window === 'undefined' ? '' : window.location.origin)
  const detail = firstLine(firing.text)

  return (
    <DataRow density="auto" className={ROW_GRID}>
      <DataRowLead className="h-5">
        <StateRing {...firingRing(firing)} />
      </DataRowLead>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-baseline gap-x-3 @max-2xl/list:flex-col @max-2xl/list:items-stretch">
          <FiringSubject
            target={target}
            className="min-w-0 shrink-0 truncate font-medium @min-2xl/list:max-w-[60%]"
          >
            {firing.title}
          </FiringSubject>
          {detail && (
            <CodeText className="min-w-0 flex-1 truncate text-muted-foreground @max-2xl/list:text-2xs">
              {detail}
            </CodeText>
          )}
        </span>
        <span className="text-pretty text-2xs text-muted-foreground">
          {isRuleShown && (
            <Link
              to="/console/alerts/$ruleId"
              params={{ ruleId: firing.ruleId }}
              className={cn(
                ROW_CONTROL,
                'focus-ring rounded-sm underline-offset-4 hover:text-foreground hover:underline',
              )}
            >
              {firing.ruleName}
            </Link>
          )}
          {firingNotes(firing, !isRuleShown).map((note, index) => (
            <span key={index}>
              {(isRuleShown || index > 0) && ' · '}
              <span className={TONE_INK[note.tone]}>{note.text}</span>
            </span>
          ))}
        </span>
      </span>
      <DataRowMeta className="flex h-5 items-center justify-end @min-2xl/list:col-start-4">
        <time dateTime={firing.createdAt.toISOString()} title={formatDateTime(firing.createdAt)}>
          {formatAge(firing.createdAt)}
        </time>
      </DataRowMeta>
      <FiringAction
        firing={firing}
        isRuleShown={isRuleShown}
        className={cn(
          ROW_CONTROL,
          'col-start-2 justify-self-start @min-2xl/list:col-start-3 @min-2xl/list:row-start-1 @min-2xl/list:-my-0.5',
        )}
      />
    </DataRow>
  )
}
