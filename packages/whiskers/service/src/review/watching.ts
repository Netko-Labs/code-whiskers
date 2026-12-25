import { dropStudioCache, readFromStudio } from '../shared/studio'
import { DOCS_PATHS } from './docs-only/constants'
import type { RepositorySettings } from './types'

// Unsure means read it: a repository whose docs skip is off must not lose reviews to an outage.
const FALLBACK: RepositorySettings = {
  isWatched: true,
  isDocsOnlySkipped: false,
  docsPaths: [...DOCS_PATHS],
  unreviewedPaths: [],
}

/**
 * How the console set this repository up, asked afresh: a pause or its end counts from the next push
 * on. Anything studio cannot answer for — never synced, studio down, no token — keeps reviewing
 * every push: silence must never quietly switch reviews off.
 */
export async function repositorySettings(repo: string): Promise<RepositorySettings> {
  dropStudioCache('repository')
  const { value } = await readFromStudio<Partial<RepositorySettings>>('repository', { repo }, {})
  return {
    isWatched: value.isWatched ?? FALLBACK.isWatched,
    isDocsOnlySkipped: value.isDocsOnlySkipped ?? FALLBACK.isDocsOnlySkipped,
    docsPaths: value.docsPaths ?? FALLBACK.docsPaths,
    unreviewedPaths: value.unreviewedPaths ?? FALLBACK.unreviewedPaths,
  }
}

export async function isRepositoryWatched(repo: string): Promise<boolean> {
  return (await repositorySettings(repo)).isWatched
}
