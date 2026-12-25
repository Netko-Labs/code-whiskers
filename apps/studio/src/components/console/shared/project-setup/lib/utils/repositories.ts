import { slugOf } from '@/shared/github-url'
import type { RepositoryListState, RepositoryOption } from '../types'

const NO_REPOSITORY = ''

/** `linked` stays on offer even when GitHub no longer lists it, or saving a name would unlink it. */
export function repositoryOptionsOf(
  repos: { owner: string; name: string }[],
  linked: string | null = null,
): RepositoryOption[] {
  const slugs = new Set(repos.map(slugOf))
  if (linked) slugs.add(linked)
  return [
    { value: NO_REPOSITORY, label: 'No repository' },
    ...[...slugs].sort((a, b) => a.localeCompare(b)).map((slug) => ({ value: slug, label: slug })),
  ]
}

/** A list that only failed to refresh is still the list. */
export function repositoryListStateOf(
  repos: unknown[] | undefined,
  isError: boolean,
): RepositoryListState {
  if (!repos) return isError ? 'failed' : 'ready'
  return repos.length === 0 ? 'empty' : 'ready'
}
