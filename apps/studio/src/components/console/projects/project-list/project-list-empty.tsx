import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'

export function ProjectListEmpty() {
  return (
    <EmptyState
      title="No projects yet"
      description="A project is where one app’s errors, logs and traces land. Create one, copy its steps, and watch the first event arrive."
      action={
        <Link to="/console/projects/new" className={buttonVariants({ size: 'sm' })}>
          Set up a project
        </Link>
      }
    />
  )
}
