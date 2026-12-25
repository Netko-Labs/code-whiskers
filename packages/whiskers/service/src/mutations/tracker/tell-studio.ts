import type { Project } from '@code-whiskers/whiskers-domain'
import { postToStudio } from '../../shared/studio'

/** `previousRepository` only when the link changed: absent, studio reads it as a new project. */
export const tellOfProject = (
  { id, name, repository }: Pick<Project, 'id' | 'name' | 'repository'>,
  previousRepository?: string | null,
): Promise<boolean> =>
  postToStudio('projects/created', { projectId: id, name, repository, previousRepository })
