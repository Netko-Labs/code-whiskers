import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import {
  changeRepository,
  type RepositoryChange,
  repositoriesQuery,
} from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { useConsoleStore } from '../../../../use-console-store'
import type { RepositoryChanger } from '../types'
import { changeWords, settingsBefore } from '../utils'

/** Shown at once and undone from its toast; a refused change goes back by itself. */
export function repositoryChanger(queryClient: QueryClient): RepositoryChanger {
  const { queryKey } = repositoriesQuery()
  const flash = (message: string, onUndo?: () => void) =>
    useConsoleStore.getState().flash(message, onUndo)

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
        useConsoleStore.getState().flashFailure(`Not saved: ${failureReason(error)}`)
        return false
      }
    }

    const before = settingsBefore(repository, change)
    const isSaved = await save(change, before)
    if (isSaved) flash(changeWords(repository, change), () => void save(before, change))
    return isSaved
  }
}

export function useRepositoryChange(): RepositoryChanger {
  const queryClient = useQueryClient()
  return useMemo(() => repositoryChanger(queryClient), [queryClient])
}
