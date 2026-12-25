import { useState } from 'react'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { firstShown, ShowMore } from '../../shared/show-more'
import { activityView, type IssueActivityProps, RECENT_ACTIVITY, useIssueActivity } from '../lib'
import { ActivitySkeleton } from './activity-skeleton'
import { IssueActivityEntry } from './issue-activity-entry'
import { IssueCommentBox } from './issue-comment-box'

/** What the team decided and said, the newest first, and the place to add to it. */
export function IssueActivity({ issue }: IssueActivityProps) {
  const { entries, status, retry } = useIssueActivity(issue)
  const [isWhole, setWhole] = useState(false)
  const shown = isWhole ? entries : entries.slice(0, firstShown(entries.length, RECENT_ACTIVITY))

  return (
    <Section title="Activity">
      <IssueCommentBox issue={issue} />
      {status === 'pending' && <ActivitySkeleton />}
      {status === 'failed' && <LoadNote onRetry={retry}>The activity did not load.</LoadNote>}
      {status === 'ready' && entries.length === 0 && (
        <p className="m-0 text-muted-foreground text-ui">Nothing decided yet.</p>
      )}
      {shown.length > 0 && (
        <ol className="m-0 flex list-none flex-col gap-4 p-0">
          {shown.map((entry) => (
            <IssueActivityEntry key={entry.id} view={activityView(entry, issue.level)} />
          ))}
        </ol>
      )}
      <ShowMore
        count={entries.length - shown.length}
        what="earlier"
        onShow={() => setWhole(true)}
      />
    </Section>
  )
}
