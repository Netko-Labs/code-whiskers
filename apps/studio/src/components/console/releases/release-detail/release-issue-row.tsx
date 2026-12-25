import { Link } from '@tanstack/react-router'
import {
  DataRow,
  DataRowLead,
  DataRowMeta,
  DataRowNote,
  DataRowText,
} from '@/components/shared/data-list'
import { countOf } from '@/components/shared/stats'
import { StateRing } from '@/components/shared/status'
import { formatAge } from '@/shared/format-date'
import { IssueCulprit } from '../../shared/issue-ui'
import { issueRing } from '../../shared/ring-state'
import type { ReleaseIssueRowProps } from './lib'

export function ReleaseIssueRow({ issue }: ReleaseIssueRowProps) {
  return (
    <DataRow render={<Link to="/console/issues/$issueId" params={{ issueId: issue.id }} />}>
      <DataRowLead>
        <StateRing {...issueRing(issue)} />
      </DataRowLead>
      <DataRowText
        title={issue.title}
        description={issue.culprit && <IssueCulprit culprit={issue.culprit} className="text-2xs" />}
      />
      <DataRowNote isOptional>{countOf(issue.eventCount, 'event')}</DataRowNote>
      <DataRowMeta className="w-9 text-right">{formatAge(issue.lastSeen)}</DataRowMeta>
    </DataRow>
  )
}
