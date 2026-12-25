import type { Repository } from '@/integrations/studio-api'

/** Reviews are switched off for these. GitHub writes a name in any case, so they compare in lower. */
export function pausedSlugsOf(repositories: Repository[] | undefined): ReadonlySet<string> {
  return new Set(
    repositories
      ?.filter(({ isWatched }) => !isWatched)
      .map(({ owner, name }) => `${owner}/${name}`.toLowerCase()),
  )
}
