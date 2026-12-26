import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import {
  DataRow,
  DataRowLead,
  DataRowMeta,
  DataRowText,
  ROW_CONTROL,
  RowFacts,
} from '@/components/shared/data-list'
import { CodeText } from '@/components/shared/prose'
import { StateRing, TONE_INK } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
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
      <DataRowLead>
        <StateRing {...firingRing(firing)} />
      </DataRowLead>
      <span className="flex min-w-0 flex-1 flex-col">
        <DataRowText
          title={
            /* Room above, so the link's own box is 24px and keeps clear of the rule's link below. */
            <FiringSubject target={target} className="pt-2">
              {firing.title}
            </FiringSubject>
          }
          description={
            detail && (
              <CodeText dir="auto" className="block truncate">
                {detail}
              </CodeText>
            )
          }
        />
        <span className="wrap-anywhere text-pretty text-2xs text-muted-foreground">
          <RowFacts
            lead={
              isRuleShown && (
                <Link
                  to="/console/alerts/$ruleId"
                  params={{ ruleId: firing.ruleId }}
                  className={cn(ROW_CONTROL, QUIET_LINK)}
                >
                  <bdi>{firing.ruleName}</bdi>
                </Link>
              )
            }
          >
            {firingNotes(firing, !isRuleShown).map((note, index) => (
              <span key={index} className={TONE_INK[note.tone]}>
                {note.text}
              </span>
            ))}
          </RowFacts>
        </span>
      </span>
      <DataRowMeta className="text-right @min-2xl/list:col-start-4">
        <time dateTime={firing.createdAt.toISOString()} title={formatDateTime(firing.createdAt)}>
          {formatAge(firing.createdAt)}
        </time>
      </DataRowMeta>
      <FiringAction
        firing={firing}
        isRuleShown={isRuleShown}
        className={cn(
          ROW_CONTROL,
          'col-start-2 justify-self-start @min-2xl/list:col-start-3 @min-2xl/list:row-start-1 @min-2xl/list:self-center',
        )}
      />
    </DataRow>
  )
}
