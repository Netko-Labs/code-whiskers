import { useState } from 'react'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { elsewhereSentence } from '../scope-empty'
import { firstShown, ShowMore } from '../show-more'
import { ActivityEntry } from './activity-entry'
import { ActivitySkeleton } from './activity-skeleton'
import { CommentBox } from './comment-box'
import { activityView, type ItemActivityProps, RECENT_ACTIVITY, useItemActivity } from './lib'

/** What the team decided and said, the newest first, and the place to add to it. */
export function ItemActivity({ subject, noun, level }: ItemActivityProps) {
  const { foreignOwner, entries, status, retry } = useItemActivity(subject)
  const [isWhole, setWhole] = useState(false)
  const shown = isWhole ? entries : entries.slice(0, firstShown(entries.length, RECENT_ACTIVITY))

  if (foreignOwner) {
    return (
      <Section title="Activity">
        <p className="m-0 text-muted-foreground text-ui">
          {elsewhereSentence('Decisions and comments', foreignOwner)}
        </p>
      </Section>
    )
  }

  return (
    <Section title="Activity">
      <CommentBox subject={subject} noun={noun} />
      {status === 'pending' && <ActivitySkeleton />}
      {status === 'failed' && <LoadNote onRetry={retry}>The activity did not load.</LoadNote>}
      {status === 'ready' && entries.length === 0 && (
        <p className="m-0 text-muted-foreground text-ui">No comments yet.</p>
      )}
      {shown.length > 0 && (
        <ol className="m-0 flex list-none flex-col gap-4 p-0">
          {shown.map((entry) => (
            <ActivityEntry key={entry.id} view={activityView(entry, level)} />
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
