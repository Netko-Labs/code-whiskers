import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'

export function MemoryConnect() {
  return (
    <EmptyState
      title="Connect GitHub first"
      description="A note belongs to one of your organizations. Connect one, then write down what a reviewer should know."
      action={
        <Link to="/console/repositories" className={buttonVariants({ size: 'sm' })}>
          Connect a repository
        </Link>
      }
    />
  )
}
