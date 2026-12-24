import type { RepositoryListState } from '../../../shared/project-setup'

/** What the choice does, or why there is none to make. */
export const REPOSITORY_HINT: Record<RepositoryListState, string> = {
  ready:
    'Its errors then show beside its reviews, and releases read their commits from it. You can change this later.',
  empty: 'No repository is connected yet. Create the project now and link one later.',
  failed: 'Your repositories did not load. Create the project now and link one later.',
}

export const NAME_MISSING = 'Give the project a name'
