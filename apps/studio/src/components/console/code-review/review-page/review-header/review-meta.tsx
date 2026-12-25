import { Link } from '@tanstack/react-router'
import { QUIET_LINK } from '@/components/shared/text-link'
import { diffLabel } from '../../shared/review-model'
import { StackPlace } from '../../shared/stack-place'
import type { ReviewThreadProps } from '../lib'

/** Which pull request it is: whose, from where, into what, and how big. */
export function ReviewMeta({ thread }: ReviewThreadProps) {
  const { slug, target, latest, pull, facts } = thread
  const headRef = pull?.headRef ?? latest.headRef
  const author = pull?.author ?? latest.author
  const diff = diffLabel(latest)

  return (
    <>
      <span>
        <Link to="/console/pull-requests" search={{ scope: slug }} className={QUIET_LINK}>
          {slug}
        </Link>
        <span className="font-mono text-foreground">#{target.prNumber}</span>
      </span>
      {author && <span>{author}</span>}
      {headRef && (
        <span className="font-mono">
          {headRef}
          {pull?.baseRef && ` → ${pull.baseRef}`}
        </span>
      )}
      {pull && <StackPlace pull={pull} />}
      {diff && <span className="font-mono">{diff}</span>}
      {facts.isDraft && <span>Draft</span>}
    </>
  )
}
