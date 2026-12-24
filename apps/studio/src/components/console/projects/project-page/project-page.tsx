import { PageBody } from '@/components/shared/page'
import { KEYS_ANCHOR } from '../../shared/project-setup'
import { ProjectColumn } from '../shared/project-column'
import { ProjectGate } from '../shared/project-gate'
import { DEPLOYS_ANCHOR, type ProjectPageProps } from './lib'
import { ProjectAnchor } from './project-anchor'
import { ProjectConnect } from './project-connect'
import { ProjectDangerZone } from './project-danger-zone'
import { ProjectDeploys } from './project-deploys'
import { ProjectGeneral } from './project-general'
import { ProjectHeader } from './project-header'
import { ProjectKeys } from './project-keys'
import { ProjectSignals } from './project-signals'
import { ProjectSkeleton } from './project-skeleton'

/** Is it receiving, how to make it, then everything that can be changed about it. */
export function ProjectPage({ projectId }: ProjectPageProps) {
  return (
    <ProjectGate projectId={projectId} skeleton={<ProjectSkeleton />}>
      {(project) => (
        <ProjectColumn>
          <ProjectHeader project={project} />
          <PageBody className="animate-enter-up gap-10 pt-2">
            <ProjectSignals project={project} />
            <ProjectConnect project={project} />
            <ProjectGeneral project={project} />
            <ProjectAnchor id={KEYS_ANCHOR}>
              <ProjectKeys project={project} />
            </ProjectAnchor>
            <ProjectAnchor id={DEPLOYS_ANCHOR}>
              <ProjectDeploys project={project} />
            </ProjectAnchor>
            <ProjectDangerZone project={project} />
          </PageBody>
        </ProjectColumn>
      )}
    </ProjectGate>
  )
}
