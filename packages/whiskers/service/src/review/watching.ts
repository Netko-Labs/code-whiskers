import { DOCS_PATHS } from './docs-only/constants'
import { readFromStudio } from './studio-client'
import type { RepositorySettings } from './types'

// Unsure means read it: a repository whose docs skip is off must not lose reviews to an outage.
const FALLBACK: RepositorySettings = {
  isWatched: true,
  isDocsOnlySkipped: false,
  docsPaths: [...DOCS_PATHS],
}

/**
 * How the console set this repository up. Anything studio cannot answer for — never synced,
 * studio down, no token — keeps reviewing every push: silence must never quietly switch reviews off.
 */
export async function repositorySettings(repo: string): Promise<RepositorySettings> {
  const { value } = await readFromStudio<Partial<RepositorySettings>>('repository', { repo }, {})
  return {
    isWatched: value.isWatched ?? FALLBACK.isWatched,
    isDocsOnlySkipped: value.isDocsOnlySkipped ?? FALLBACK.isDocsOnlySkipped,
    docsPaths: value.docsPaths ?? FALLBACK.docsPaths,
  }
}

export async function isRepositoryWatched(repo: string): Promise<boolean> {
  return (await repositorySettings(repo)).isWatched
}
