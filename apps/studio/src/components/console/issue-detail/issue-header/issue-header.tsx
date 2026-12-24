import { PageHeader } from '@/components/shared/page'
import { StateRing } from '@/components/shared/status'
import { issueRing } from '../../shared/ring-state'
import { errorsOf, type IssueHeaderProps, placeOf, rootCauseOf } from '../lib'
import { IssueActions } from './issue-actions'
import { IssueCause } from './issue-cause'
import { IssueMeta } from './issue-meta'
import { IssuePlace } from './issue-place'
import { IssueStanding } from './issue-standing'

/** The decision: what broke, where in our code, whether it still happens, and what to do about it. */
export function IssueHeader({ issue, event, isPage }: IssueHeaderProps) {
  const cause = event ? rootCauseOf(errorsOf(event)) : null

  return (
    <PageHeader
      titleAs={isPage ? 'h1' : 'h2'}
      lead={<StateRing {...issueRing(issue)} size="lg" className="mt-1" />}
      title={
        <span className="line-clamp-4 @4xl:line-clamp-2" title={issue.title}>
          {issue.title}
        </span>
      }
      description={
        <span className="flex flex-col items-start gap-1.5">
          {cause && <IssueCause cause={cause} />}
          <IssuePlace frame={placeOf(event)} culprit={issue.culprit} />
          <IssueStanding issue={issue} />
        </span>
      }
      meta={<IssueMeta issue={issue} isPage={isPage} />}
      actions={<IssueActions issue={issue} />}
      className="[&>div]:pb-6 [&_p]:max-w-none"
    />
  )
}
