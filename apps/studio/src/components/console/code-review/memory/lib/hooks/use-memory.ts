import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { memoryQuery, organizationsQuery, repositoriesQuery } from '@/integrations/studio-api'
import type { MemoryState, MemoryTab } from '../types'
import { isOnTab, sortNotes } from '../utils'

export function useMemory(): MemoryState {
  const notes = useQuery({ ...memoryQuery(), retry: false })
  const organizations = useQuery({ ...organizationsQuery(), retry: false })
  const repositories = useQuery({ ...repositoriesQuery(), retry: false })

  const { data: noteData, refetch: refetchNotes } = notes
  const { data: orgData, refetch: refetchOrganizations } = organizations
  const { data: repoData } = repositories
  const isLoading = notes.isLoading || organizations.isLoading
  const isError = notes.isError || organizations.isLoadingError
  return useMemo(() => {
    const all = sortNotes(noteData ?? [])
    const count = (tab: MemoryTab) => all.filter((note) => isOnTab(note, tab)).length
    return {
      notes: all,
      organizations: orgData ?? [],
      repositories: repoData ?? [],
      counts: {
        all: count('all'),
        retired: count('retired'),
        rule: count('rule'),
        dont_flag: count('dont_flag'),
        lesson: count('lesson'),
        context: count('context'),
        preference: count('preference'),
      },
      isLoading,
      isError,
      refetch: () => {
        void refetchNotes()
        void refetchOrganizations()
      },
    }
  }, [noteData, orgData, repoData, isLoading, isError, refetchNotes, refetchOrganizations])
}
