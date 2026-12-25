import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { PageBody, PageHeader } from '@/components/shared/page'
import { ProjectColumn } from '../shared/project-column'
import { ProjectGate } from '../shared/project-gate'
import type { ProjectSetupPageProps } from './lib'
import { SetupSkeleton } from './setup-skeleton'
import { SetupSteps } from './setup-steps'

/** From an empty project to its first event, and to whoever hears about the next one. */
export function ProjectSetupPage({ projectId, search }: ProjectSetupPageProps) {
  return (
    <ProjectGate projectId={projectId} skeleton={<SetupSkeleton />}>
      {(project) => (
        <ProjectColumn>
          <PageHeader
            title={`Set up ${project.name}`}
            description="Copy the steps, run the app, and watch the event land."
            actions={
              <Link
                to="/console/projects/$projectId"
                params={{ projectId }}
                activeOptions={{ exact: true }}
                className={buttonVariants({ size: 'sm', variant: 'outline' })}
              >
                Open the project
              </Link>
            }
          />
          <PageBody className="animate-enter-up gap-12 pt-2">
            <SetupSteps project={project} search={search} />
          </PageBody>
        </ProjectColumn>
      )}
    </ProjectGate>
  )
}
