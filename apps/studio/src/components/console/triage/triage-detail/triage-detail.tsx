import { IssueDetail } from '../../issue-detail'
import type { TriageDetailProps } from '../lib'
import { AlertDetail } from './alert-detail'
import { DecisionDetail } from './decision-detail'

/** What is open, with what can be done about it; its own page has the rest. */
export function TriageDetail({ entry }: TriageDetailProps) {
  const { issue, alert, triage } = entry.item

  return (
    <div className="flex min-h-0 flex-1 animate-enter flex-col">
      {issue && <IssueDetail issueId={issue.id} seed={issue} />}
      {alert && <AlertDetail entry={entry} rule={alert} />}
      {!issue && triage && <DecisionDetail entry={entry} target={triage} />}
    </div>
  )
}
