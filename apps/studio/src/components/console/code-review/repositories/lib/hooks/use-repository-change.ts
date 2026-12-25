import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import {
  changeRepository,
  type RepositoryChange,
  repositoriesQuery,
} from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { flash, flashFailure } from '../../../../shared/flash'
import type { RepositoryChanger } from '../types'
import { changeWords, isStanding, settingsBefore } from '../utils'

/**
 * Shown at once and undone from its toast, unless somebody changed the same again since; a refused
 * change goes back by itself.
 */
export function repositoryChanger(queryClient: QueryClient): RepositoryChanger {
  const { queryKey } = repositoriesQuery()

  return async (repository, change) => {
    const show = (fields: RepositoryChange) =>
      queryClient.setQueryData(queryKey, (repositories) =>
        repositories?.map((other) =>
          other.id === repository.id ? { ...other, ...fields } : other,
        ),
      )
    const save = async (next: RepositoryChange, before: RepositoryChange): Promise<boolean> => {
      await queryClient.cancelQueries({ queryKey })
      show(next)
      try {
        await changeRepository(repository.id, next)
        return true
      } catch (error) {
        show(before)
        flashFailure(`Not saved: ${failureReason(error)}`)
        return false
      }
    }

    const before = settingsBefore(repository, change)
    const undo = () => {
      const now = queryClient.getQueryData(queryKey)?.find(({ id }) => id === repository.id)
      if (!now || isStanding(now, change)) return void save(before, change)
      if (isStanding(now, before)) return
      flashFailure(`Not undone: the settings of ${repository.name} were changed again since.`)
    }
    const isSaved = await save(change, before)
    if (isSaved) flash(changeWords(repository, change), undo)
    return isSaved
  }
}

export function useRepositoryChange(): RepositoryChanger {
  const queryClient = useQueryClient()
  return useMemo(() => repositoryChanger(queryClient), [queryClient])
}
