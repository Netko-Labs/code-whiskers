import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'

const SECOND =
  'focus-ring rounded-sm text-muted-foreground text-ui underline-offset-4 hover:underline'

export function SavedQueriesEmpty() {
  return (
    <EmptyState
      title="Nothing saved yet"
      description="Filter issues, logs or traces down to what you keep coming back to, then press Save view. It opens from here as you left it, for you or for your team."
      action={
        <Link
          to="/console/$section"
          params={{ section: 'issues' }}
          className={buttonVariants({ size: 'sm' })}
        >
          Open issues
        </Link>
      }
      secondary={
        <>
          <Link to="/console/live-logs" className={SECOND}>
            Live logs
          </Link>
          <Link to="/console/traces" className={SECOND}>
            Traces
          </Link>
        </>
      }
    />
  )
}
