import { Section } from '@/components/shared/page'
import { WayOn } from '@/components/shared/text-link'
import { DeploySnippet } from '../../shared/release-ui'
import type { ProjectSectionProps } from './lib'

export function ProjectDeploys({ project }: ProjectSectionProps) {
  return (
    <Section
      title="Deploys"
      description="Report each one from CI, and its release says where it runs and what it broke."
      actions={
        <WayOn to="/console/releases" search={{ project: project.id }}>
          Its releases
        </WayOn>
      }
    >
      <DeploySnippet project={project} />
    </Section>
  )
}
