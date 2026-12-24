import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { DataRow, DataRowLead, DataRowMeta, DataRowText } from '@/components/shared/data-list'
import { formatInteger } from '@/components/shared/stats'
import { StateRing } from '@/components/shared/status'
import { formatAge } from '@/shared/format-date'
import { lastSignalAt, projectRing } from '../../shared/ring-state'
import { COLUMN, openIssueWords, type ProjectListRowProps, signalsOf, stateWords } from './lib'

export function ProjectListRow({ project }: ProjectListRowProps) {
  const last = lastSignalAt(project)
  const state = stateWords(project)
  const place = project.repository ?? 'No repository'

  return (
    <DataRow
      density="columns"
      render={<Link to="/console/projects/$projectId" params={{ projectId: project.id }} />}
    >
      <DataRowLead>
        <StateRing {...projectRing(project)} />
      </DataRowLead>
      <DataRowText
        title={project.name}
        description={
          <>
            <span className="@min-2xl/list:hidden">
              {[state, last && openIssueWords(project), project.repository]
                .filter(Boolean)
                .join(' · ')}
            </span>
            <span className="@max-2xl/list:hidden">{place}</span>
          </>
        }
      />
      <span className={cn(COLUMN.state, 'text-muted-foreground')}>{state}</span>
      <DataRowMeta className={COLUMN.issues}>
        {last && project.openIssues !== undefined && formatInteger(project.openIssues)}
      </DataRowMeta>
      {signalsOf(project).map(({ label, at }) => (
        <DataRowMeta key={label} className={cn(COLUMN.signal, !at && 'text-faint')}>
          {at ? formatAge(at) : last && at === null && 'never'}
        </DataRowMeta>
      ))}
      <DataRowMeta className={COLUMN.last}>{last && formatAge(last)}</DataRowMeta>
    </DataRow>
  )
}
