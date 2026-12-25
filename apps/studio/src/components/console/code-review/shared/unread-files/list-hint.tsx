import { Link } from '@tanstack/react-router'
import { INLINE_LINK } from '@/components/shared/text-link'
import type { ListHintProps } from './lib'

/** What gets a pull request past files that no review reads. */
export function ListHint({ repo, count }: ListHintProps) {
  const them = count > 1 ? 'them' : 'it'

  return (
    <p className="m-0 text-pretty text-muted-foreground text-ui">
      Once somebody has read {them}, list {them} as not reviewed under{' '}
      <Link to="/console/repositories" search={{ q: repo }} className={INLINE_LINK}>
        Repositories
      </Link>{' '}
      and run the review again.
    </p>
  )
}
