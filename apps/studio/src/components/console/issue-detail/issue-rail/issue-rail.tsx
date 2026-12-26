import { KeyValueSkeleton } from '@/components/shared/page'
import { issueTriageRef } from '../../shared/console-data'
import { ItemActivity } from '../../shared/item-activity'
import { SuspectCommits } from '../../shared/release-ui'
import { ISSUE_RAIL, type IssueRailProps, useIsRailIn } from '../lib'
import { IssueRailSkeleton } from './issue-rail-skeleton'
import { IssueSpread } from './issue-spread'

/**
 * Around the evidence: what may have caused it, what the team did about it, and where it happens.
 * Under the evidence rather than beside it, a wide enough pane has room for two columns of it.
 */
export function IssueRail({ issue, detail, isFailed }: IssueRailProps) {
  const isIn = useIsRailIn({ issue, detail, isFailed })
  if (!isIn) return <IssueRailSkeleton />

  return (
    <aside aria-label="Around this issue" className={ISSUE_RAIL}>
      <div className="flex min-w-0 flex-col gap-8">
        <SuspectCommits issueId={issue.id} projectId={issue.projectId} />
        <ItemActivity subject={issueTriageRef(issue)} noun="issue" level={issue.level} />
      </div>
      {detail && <IssueSpread detail={detail} />}
      {!detail && !isFailed && <KeyValueSkeleton rows={4} />}
    </aside>
  )
}
