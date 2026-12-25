import { buttonVariants } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'

/** A new instance: whoever is here got in because nobody has connected GitHub yet. */
export function MembersEmpty() {
  return (
    <div className="border-rule-soft border-t">
      <EmptyState
        size="inline"
        title="No members yet"
        description="They come from GitHub: whoever can reach a repository in a connected account. None is connected."
        action={
          <Link to="/console/settings/github" className={cn(buttonVariants({ size: 'sm' }))}>
            Connect GitHub
          </Link>
        }
      />
    </div>
  )
}
