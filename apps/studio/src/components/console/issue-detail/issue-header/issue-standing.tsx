import { formatAgo, formatDateTime } from '@/shared/format-date'
import { type IssueStandingProps, standingOf } from '../lib'
import { ReleaseLink } from '../shared/release-link'

const RELEASE = 'text-foreground text-xs'
/** What does not fit moves to the next line whole, and the dot before it is cut at a line's start. */
const CLAUSE =
  "relative max-w-full before:absolute before:-left-2 before:text-faint before:content-['·']"

/** One line for the person paged at night: still happening or not, and since when. */
export function IssueStanding({ issue }: IssueStandingProps) {
  const { lead, isOnce, isOneRelease } = standingOf(issue, new Date())
  const { projectId, firstSeen, lastSeen, firstRelease, lastRelease } = issue

  return (
    <span className="flex flex-wrap gap-x-3 overflow-x-clip">
      <span className="font-medium text-foreground">{lead}</span>
      {!isOnce && (
        <span className={CLAUSE}>
          <time dateTime={lastSeen.toISOString()} title={formatDateTime(lastSeen)}>
            last seen {formatAgo(lastSeen)}
          </time>
          {lastRelease && !isOneRelease && (
            <>
              {' in '}
              <ReleaseLink release={lastRelease} projectId={projectId} className={RELEASE} />
            </>
          )}
        </span>
      )}
      <span className={CLAUSE}>
        <time dateTime={firstSeen.toISOString()} title={formatDateTime(firstSeen)}>
          {isOnce ? 'seen' : 'first seen'} {formatAgo(firstSeen)}
        </time>
        {firstRelease && (
          <>
            {isOneRelease ? ', both in ' : ' in '}
            <ReleaseLink release={firstRelease} projectId={projectId} className={RELEASE} />
          </>
        )}
      </span>
    </span>
  )
}
