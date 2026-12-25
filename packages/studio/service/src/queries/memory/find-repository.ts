import { repository } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { parseRepositoryScope } from '../../shared'
import { isRepositoryNamed } from '../github'
import type { RepositoryRef } from './types'

/** `owner/name` in any case, as GitHub takes it; the answer spells it the way GitHub does. */
export const findRepositoryBySlug = async (slug: string): Promise<RepositoryRef | null> => {
  const scope = parseRepositoryScope(slug)
  if (!scope) return null
  const [row] = await db
    .select({
      id: repository.id,
      installationId: repository.installationId,
      owner: repository.owner,
      name: repository.name,
    })
    .from(repository)
    .where(isRepositoryNamed(scope))
    .limit(1)
  return row ?? null
}
