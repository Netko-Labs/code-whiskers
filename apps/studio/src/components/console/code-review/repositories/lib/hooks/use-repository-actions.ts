import { useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import {
  type Repository,
  repositoriesQuery,
  setAgentMergeAllowed,
  setDocsOnlySkipped,
  setRepositoryWatched,
} from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { useConsoleStore } from '../../../../use-console-store'
import type { RepositoryActions } from '../types'

/** The switch flips at once; a refused write flips it back and says so. */
export function useRepositoryActions(): RepositoryActions {
  const queryClient = useQueryClient()

  return useMemo(() => {
    const { queryKey } = repositoriesQuery()
    const patch = (id: number, fields: Partial<Repository>) =>
      queryClient.setQueryData(queryKey, (repos = []) =>
        repos.map((repo) => (repo.id === id ? { ...repo, ...fields } : repo)),
      )
    const flash = (message: string) => useConsoleStore.getState().flash(message)

    return {
      setWatched: (repository: Repository, isWatched: boolean) => {
        patch(repository.id, { isWatched })
        setRepositoryWatched(repository.id, isWatched)
          .then(() =>
            flash(
              isWatched
                ? `Watching ${repository.name}; its next push is reviewed, earlier ones only when you ask`
                : `${repository.name} paused; its pull requests are not reviewed`,
            ),
          )
          .catch((error: unknown) => {
            patch(repository.id, { isWatched: !isWatched })
            flash(`Not saved: ${failureReason(error)}`)
          })
      },
      setAgentMerge: (repository: Repository, isAllowed: boolean) => {
        patch(repository.id, { isAgentMergeAllowed: isAllowed })
        setAgentMergeAllowed(repository.id, isAllowed)
          .then(() =>
            flash(
              isAllowed
                ? `Agents may merge ${repository.name} once it is mergeable and CI is green`
                : `A person merges ${repository.name}; agents stop at mergeable`,
            ),
          )
          .catch((error: unknown) => {
            patch(repository.id, { isAgentMergeAllowed: !isAllowed })
            flash(`Not saved: ${failureReason(error)}`)
          })
      },
      setDocsOnly: (repository: Repository, isSkipped: boolean) => {
        patch(repository.id, { isDocsOnlySkipped: isSkipped })
        setDocsOnlySkipped(repository.id, isSkipped)
          .then(() =>
            flash(
              isSkipped
                ? `Docs-only pushes to ${repository.name} pass on the last review`
                : `Every push to ${repository.name} is reviewed, docs too`,
            ),
          )
          .catch((error: unknown) => {
            patch(repository.id, { isDocsOnlySkipped: !isSkipped })
            flash(`Not saved: ${failureReason(error)}`)
          })
      },
    }
  }, [queryClient])
}
