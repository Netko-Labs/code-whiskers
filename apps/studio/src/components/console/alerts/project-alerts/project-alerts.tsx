import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { Link } from '@tanstack/react-router'
import { LoadNote } from '@/components/shared/empty-state'
import { Section, SectionSkeleton } from '@/components/shared/page'
import { elsewhereSentence } from '../../shared/scope-empty'
import { AlertList } from './alert-list'
import { type ProjectAlertsProps, proofNote, useProjectAlerts } from './lib'

const NOBODY = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-ui'

/** The end of a setup: which rules would speak up for the project, and a way to hear one now. */
export function ProjectAlerts({ project, isTelemetry }: ProjectAlertsProps) {
  const model = useProjectAlerts(project)
  if (model.status === 'loading') {
    return (
      <SectionSkeleton>
        <Skeleton className="h-10" />
      </SectionSkeleton>
    )
  }

  const hasRules = model.status === 'ready' && model.rules.length > 0
  return (
    <Section
      title="When it breaks"
      description={hasRules && proofNote(isTelemetry, model.destinations)}
    >
      {model.status === 'failed' && (
        <LoadNote onRetry={model.retry}>The alert rules did not load.</LoadNote>
      )}
      {model.status === 'unconnected' && (
        <div className={NOBODY}>
          <span>Alert rules belong to an organization, and none is connected yet.</span>
          <Link
            to="/console/settings/github"
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            Connect GitHub
          </Link>
        </div>
      )}
      {model.status === 'elsewhere' && (
        <p className="m-0 text-ui">{elsewhereSentence('Alert rules', model.owner)}</p>
      )}
      {model.status === 'ready' &&
        (model.rules.length > 0 ? (
          <AlertList model={model} />
        ) : (
          <div className={NOBODY}>
            <span>No alert rule watches {project.name}, so nobody is told.</span>
            <Link
              to="/console/alerts/new"
              search={{ template: 'new-issues', project: project.id }}
              className={buttonVariants({ size: 'sm', variant: 'outline' })}
            >
              Create a rule
            </Link>
          </div>
        ))}
    </Section>
  )
}
