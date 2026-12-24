import { IconArrowRight } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { DataListSkeleton } from '@/components/shared/data-list'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { alertFiringsQuery } from '@/integrations/alerts-api'
import { useRetryFailed } from '../../shared/failed-reads'
import { FiringList } from '../shared/firing-list'
import { HISTORY_SHOWN, type RuleHistoryProps } from './lib'

/** What the rule really said, next to what it would have said. */
export function RuleHistory({ ruleId }: RuleHistoryProps) {
  const firings = useQuery({ ...alertFiringsQuery(ruleId), retry: false })
  const retry = useRetryFailed()

  return (
    <Section
      title="Recent alerts"
      actions={
        firings.data &&
        firings.data.length > 0 && (
          <Link
            to="/console/alerts/activity"
            search={{ rule: ruleId }}
            className="focus-ring flex items-center gap-1 rounded-sm text-2xs text-muted-foreground transition-colors hover:text-foreground"
          >
            All of them
            <IconArrowRight className="size-3" stroke={1.75} />
          </Link>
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
        <FiringList firings={firings.data.slice(0, HISTORY_SHOWN)} label="Recent alerts" isInset />
      )}
    </Section>
  )
}
