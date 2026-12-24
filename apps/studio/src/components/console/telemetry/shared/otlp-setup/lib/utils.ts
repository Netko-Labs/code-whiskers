import type { WhiskersProject } from '@/integrations/whiskers'

/** The project in scope that can ingest: one with an enabled key, the oldest first. */
export function ingestingProject(
  projects: WhiskersProject[],
  projectIds: string[] | undefined,
): WhiskersProject | null {
  const inScope = projectIds ? projects.filter((p) => projectIds.includes(p.id)) : projects
  return inScope.find((project) => project.keys.some((key) => key.isEnabled)) ?? null
}
