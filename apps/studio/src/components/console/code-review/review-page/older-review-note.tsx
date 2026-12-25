import { Link } from '@tanstack/react-router'
import { CodeText } from '@/components/shared/prose'
import { StateRing } from '@/components/shared/status'
import { INLINE_LINK } from '@/components/shared/text-link'
import { shortSha } from '../shared/review-model'
import { olderReviewNotice, type ReviewThreadProps } from './lib'

/** The header is about now; what is under it is not, and this says so. */
export function OlderReviewNote({ thread }: ReviewThreadProps) {
  const { selected, latest } = thread
  const notice = olderReviewNotice(selected, latest)
  if (!notice) return null
  const isUnread = selected.status === 'superseded' || selected.status === 'failed'

  return (
    <p className="mt-0 mb-5 flex animate-enter items-start gap-2 border-border border-y bg-surface-subtle px-gutter py-2.5 text-muted-foreground text-ui">
      <span className="flex h-lh shrink-0 items-center">
        <StateRing state="dashed" size="sm" />
      </span>
      <span className="min-w-0 text-pretty">
        {notice.reading}{' '}
        <span className="font-mono text-foreground text-xs">{shortSha(selected.headSha)}</span>
        {isUnread ? notice.unread : '.'}{' '}
        {isUnread && selected.summary && <CodeText>{`${selected.summary} `}</CodeText>}
        <Link
          to="/console/reviews/$reviewId"
          params={{ reviewId: latest.id }}
          className={INLINE_LINK}
        >
          {notice.newest}
          {notice.newestSha && <span className="font-mono text-xs"> {notice.newestSha}</span>}
        </Link>
      </span>
    </p>
  )
}
