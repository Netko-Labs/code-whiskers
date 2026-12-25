import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { deleteIssue } from '@/integrations/studio-api'
import { WHISKERS_QUERY_KEY, type WhiskersIssue } from '@/integrations/whiskers'
import { useStillHere } from '@/shared/still-here'
import { issueTriageRef } from '../../../shared/console-data'
import { flash, flashFailure } from '../../../shared/flash'
import { dropIssue } from '../../../shared/issue-lifecycle'
import type { IssueDeletion } from '../types'
import { deletedWords, notDeletedWords } from '../utils'

export function useIssueDeletion(issue: WhiskersIssue): IssueDeletion {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const isStillHere = useStillHere()
  const [isAsking, setAsking] = useState(false)
  const isDeleted = useRef(false)
  const forget = useCallback(() => {
    queryClient.removeQueries({ queryKey: [WHISKERS_QUERY_KEY, 'issue', issue.id] })
    void queryClient.invalidateQueries({ queryKey: [WHISKERS_QUERY_KEY] })
  }, [queryClient, issue.id])
  const mutation = useMutation({
    mutationFn: () => deleteIssue(issueTriageRef(issue)),
    onSuccess: ({ isGone }) => {
      isDeleted.current = true
      dropIssue(queryClient, issue.id)
      flash(deletedWords(isGone))
      if (!isStillHere()) return forget()
      return navigate({ to: '/console/issues', replace: true })
    },
    onError: (error) => flashFailure(notDeletedWords(error)),
  })

  // Once the page has left: before that, an emptied cache makes it read the deleted issue again.
  useEffect(
    () => () => {
      if (isDeleted.current) forget()
    },
    [forget],
  )

  return { isAsking, setAsking, isPending: mutation.isPending, remove: () => mutation.mutate() }
}
