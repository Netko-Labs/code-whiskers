import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  deleteWhiskersProject,
  WHISKERS_QUERY_KEY,
  type WhiskersProject,
  whiskersProjectQuery,
} from '@/integrations/whiskers'
import { failureReason } from '@/shared/failure-reason'
import { useStillHere } from '@/shared/still-here'
import { flash, flashFailure } from '../../../../shared/flash'
import type { ProjectDeletion } from '../types'
import { dropFromLists } from '../utils'

export function useProjectDeletion(project: WhiskersProject): ProjectDeletion {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const isStillHere = useStillHere()
  const [isAsking, setAsking] = useState(false)
  const isDeleted = useRef(false)
  const forget = useCallback(() => {
    queryClient.removeQueries({ queryKey: whiskersProjectQuery(project.id).queryKey })
    void queryClient.invalidateQueries({ queryKey: [WHISKERS_QUERY_KEY] })
  }, [queryClient, project.id])
  const mutation = useMutation({
    mutationFn: () => deleteWhiskersProject(project.id),
    onSuccess: () => {
      isDeleted.current = true
      dropFromLists(queryClient, project.id)
      flash(`${project.name} deleted`)
      if (!isStillHere()) return forget()
      return navigate({ to: '/console/projects', search: { scope: undefined }, replace: true })
    },
    onError: (error) => flashFailure(`Not deleted: ${failureReason(error)}`),
  })

  // Once the page has left: before that, an emptied cache makes it read the deleted project again.
  useEffect(
    () => () => {
      if (isDeleted.current) forget()
    },
    [forget],
  )

  return { isAsking, isPending: mutation.isPending, setAsking, remove: () => mutation.mutate() }
}
