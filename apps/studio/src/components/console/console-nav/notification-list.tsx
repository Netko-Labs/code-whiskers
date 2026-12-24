import { DataList, DataListSkeleton } from '@/components/shared/data-list'
import { LoadNote } from '@/components/shared/empty-state'
import { useConsoleStore } from '../use-console-store'
import { countText, moreText, type NotificationListProps, quietText } from './lib'
import { NotificationMore } from './notification-more'
import { NotificationRow } from './notification-row'

/** An unread list that failed to load is not an empty one, so it never says "nothing". */
export function NotificationList({ notifications, onLeave }: NotificationListProps) {
  const { notes, moreInInbox, moreAssigned, isCut, unreadIds, isLoading, gap, retry } =
    notifications

  if (notes.length === 0 && isLoading) {
    return <DataListSkeleton rows={3} density="auto" className="[&>div]:px-3" />
  }

  return (
    <>
      {notes.length > 0 && (
        <DataList
          label="Notifications"
          className="max-h-[min(528px,70dvh)] overflow-y-auto overscroll-contain py-1"
        >
          {notes.map((note) => (
            <NotificationRow
              key={note.id}
              note={note}
              isUnread={unreadIds.has(note.id)}
              onOpen={() => {
                useConsoleStore.getState().markRead(note.news)
                onLeave()
              }}
            />
          ))}
        </DataList>
      )}
      {gap ? (
        <LoadNote onRetry={retry} className="border-border px-3 py-3 text-2xs not-first:border-t">
          {gap}
        </LoadNote>
      ) : (
        <>
          {notes.length === 0 && (
            <p className="m-0 text-pretty px-6 py-8 text-center text-muted-foreground text-ui">
              {quietText(notifications, isCut)}
            </p>
          )}
          {notes.length + moreInInbox > 0 && (
            <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-border border-t px-3 py-2.5 text-2xs">
              <NotificationMore bucket="inbox" onLeave={onLeave}>
                {moreText(notifications, isCut)}
              </NotificationMore>
              {moreAssigned > 0 && (
                <NotificationMore bucket="assigned" onLeave={onLeave}>
                  {countText(moreAssigned)} more assigned to you
                </NotificationMore>
              )}
            </div>
          )}
        </>
      )}
    </>
  )
}
