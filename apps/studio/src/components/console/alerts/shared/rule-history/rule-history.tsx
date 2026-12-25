import { useQuery } from '@tanstack/react-query'
import { DataList, DataListSkeleton } from '@/components/shared/data-list'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { WayOn } from '@/components/shared/text-link'
import { alertFiringsQuery } from '@/integrations/alerts-api'
import { useRetryFailed } from '../../../shared/failed-reads'
import { FiringRow } from '../firing-list'
import { HISTORY_SHOWN } from './constants'
import type { RuleHistoryProps } from './types'

/** What the rule really said, next to what it would have said. */
export function RuleHistory({ ruleId }: RuleHistoryProps) {
  const firings = useQuery({ ...alertFiringsQuery({ ruleId }), retry: false })
  const retry = useRetryFailed()

  return (
    <Section
      title="Recent alerts"
      actions={
        firings.data &&
        firings.data.length > 0 && (
          <WayOn to="/console/alerts/activity" search={{ rule: ruleId }}>
            All of them
          </WayOn>
        )
      }
    >
      {firings.isLoadingError ? (
        <LoadNote onRetry={retry}>What it sent did not load.</LoadNote>
      ) : !firings.data ? (
        <DataListSkeleton rows={3} density="auto" isInset />
      ) : firings.data.length === 0 ? (
        <p className="m-0 text-muted-foreground text-ui">It has not fired yet.</p>
      ) : (
        <DataList label="Recent alerts" isInset>
          {firings.data.slice(0, HISTORY_SHOWN).map((firing) => (
            <FiringRow key={firing.id} firing={firing} isRuleShown={false} />
          ))}
        </DataList>
      )}
    </Section>
  )
}
