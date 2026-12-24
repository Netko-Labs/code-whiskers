import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import {
  createdSchema,
  type MemoryNoteInput,
  type MemoryNotePatch,
  memoryActivityListSchema,
  memoryChangeSchema,
  memoryNoteListSchema,
  okSchema,
} from '../lib'

/** Realtime's `memory` topic invalidates both when whiskers learns something. */
export const memoryQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'memory'],
    queryFn: () => fetchStudio('/memory', memoryNoteListSchema),
  })

export const memoryActivityQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'memory-activity'],
    queryFn: () => fetchStudio('/memory/activity', memoryActivityListSchema),
  })

export const createMemoryNote = (input: MemoryNoteInput) =>
  fetchStudio('/memory', createdSchema, 'POST', input)

export const updateMemoryNote = (id: string, patch: MemoryNotePatch) =>
  fetchStudio(`/memory/${id}`, memoryChangeSchema, 'PATCH', patch)

export const deleteMemoryNote = (id: string) =>
  fetchStudio(`/memory/${id}`, memoryChangeSchema, 'DELETE')

export const undoMemoryActivity = (id: string) =>
  fetchStudio(`/memory/activity/${id}/undo`, okSchema, 'POST')
