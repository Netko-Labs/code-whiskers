import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { PageBody, PageHeader } from '@/components/shared/page'
import { DEFAULT_PLATFORM, ProjectGuide } from '../../shared/project-setup'
import { ProjectColumn } from '../shared/project-column'
import { ProjectGate } from '../shared/project-gate'
import { type ProjectSetupPageProps, useSetupPlatform } from './lib'
import { SetupSkeleton } from './setup-skeleton'

/** From an empty project to its first event, on one page. */
export function ProjectSetupPage({ projectId, search }: ProjectSetupPageProps) {
  const setPlatform = useSetupPlatform(projectId)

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
                Open project
              </Link>
            }
          />
          <PageBody className="animate-enter-up pt-2">
            <ProjectGuide
              project={project}
              platform={search.platform ?? DEFAULT_PLATFORM}
              onPlatform={setPlatform}
            />
          </PageBody>
        </ProjectColumn>
      )}
    </ProjectGate>
  )
}
