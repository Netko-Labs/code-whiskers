import { Link } from '@tanstack/react-router'
import { Section } from '@/components/shared/page'
import { DeploySnippet } from '../../shared/release-ui'
import type { ProjectSectionProps } from './lib'

export function ProjectDeploys({ project }: ProjectSectionProps) {
  return (
    <Section
      title="Deploys"
      description="Report each one from CI, and its release says where it runs and what it broke."
      actions={
        <Link
          to="/console/releases"
          search={{ project: project.id }}
          className="focus-ring rounded-sm text-muted-foreground text-ui underline-offset-4 hover:text-foreground hover:underline"
        >
          See releases
        </Link>
      }
    >
      <DeploySnippet project={project} />
    </Section>
  )
}
