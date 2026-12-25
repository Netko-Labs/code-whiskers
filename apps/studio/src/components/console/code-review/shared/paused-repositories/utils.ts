import type { Repository } from '@/integrations/studio-api'
import { slugOf } from '@/shared/github-url'

/** Reviews are switched off for these. GitHub writes a name in any case, so they compare in lower. */
export function pausedSlugsOf(repositories: Repository[] | undefined): ReadonlySet<string> {
  return new Set(
    repositories
      ?.filter(({ isWatched }) => !isWatched)
      .map((repository) => slugOf(repository).toLowerCase()),
  )
}
