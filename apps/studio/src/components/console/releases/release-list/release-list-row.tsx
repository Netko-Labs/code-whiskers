import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import {
  DataRow,
  DataRowLead,
  DataRowMeta,
  DataRowText,
  ROW_FACT,
} from '@/components/shared/data-list'
import { countOf, formatCount, Sparkline } from '@/components/shared/stats'
import { StateRing } from '@/components/shared/status'
import { FACT_DOT } from '@/shared/facts'
import { formatAge } from '@/shared/format-date'
import { shortRelease } from '../../shared/issue-lifecycle'
import { releaseRing } from '../../shared/ring-state'
import { ReleasePlaces } from '../shared/release-places'
import { COLUMN, outcomesOf, type ReleaseListRowProps, SPARK_HEIGHT, SPARK_WIDTH } from './lib'

export function ReleaseListRow({ release, projectName, scale }: ReleaseListRowProps) {
  const outcomes = outcomesOf(release)
  const events = `${countOf(release.events, 'event')} in all, the last two weeks by day`

  return (
    <DataRow
      density="columns"
      render={
        <Link
          to="/console/releases/$version"
          params={{ version: release.release }}
          search={{ project: release.projectId }}
        />
      }
    >
      <DataRowLead>
        <StateRing {...releaseRing(release)} />
      </DataRowLead>
      <DataRowText
        isWhole
        title={
          <span className="font-mono leading-none" title={release.release}>
            {shortRelease(release.release)}
          </span>
        }
        description={
          <>
            <span className="@min-2xl/list:hidden">
              {outcomes.map(({ text }) => text).join(FACT_DOT)}
              {projectName && FACT_DOT}
            </span>
            <span className={ROW_FACT}>{projectName}</span>
            <span className="@max-2xl/list:block @min-4xl/list:hidden">
              {projectName && <span className="@max-2xl/list:hidden">{FACT_DOT}</span>}
              <ReleasePlaces environments={release.environments} />
            </span>
          </>
        }
      />
      <span className={cn(COLUMN.outcome, 'text-muted-foreground')}>
        {outcomes.map((outcome, index) => (
          <span key={outcome.text} className={cn(outcome.isOpen && 'text-foreground')}>
            {index > 0 && FACT_DOT}
            {outcome.text}
          </span>
        ))}
      </span>
      <span className={COLUMN.trend} title={events}>
        <Sparkline
          values={release.trend}
          max={scale}
          variant="bars"
          tone="neutral"
          width={SPARK_WIDTH}
          height={SPARK_HEIGHT}
          label={events}
        />
      </span>
      <span
        aria-hidden
        className={cn(COLUMN.events, 'font-mono text-2xs text-muted-foreground tabular-nums')}
      >
        {formatCount(release.events)}
      </span>
      <ReleasePlaces
        environments={release.environments}
        className={cn(COLUMN.places, 'text-muted-foreground')}
      />
      <DataRowMeta className={COLUMN.age}>{formatAge(release.firstSeen)}</DataRowMeta>
    </DataRow>
  )
}
