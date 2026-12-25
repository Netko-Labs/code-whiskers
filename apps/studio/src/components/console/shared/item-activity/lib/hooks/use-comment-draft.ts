import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import {
  postTriageComment,
  type TriageItemRef,
  triageActivityQuery,
  triageKey,
} from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { useConsoleStore } from '../../../../use-console-store'
import { useViewer } from '../../../console-data'
import type { CommentDraft } from '../types'
import { withUnposted } from '../utils'

/**
 * The draft outlives a look at something else and a reload, and comes back when a post fails. It
 * goes by its writer too: once a session ended, somebody else can sign in in the same tab.
 */
export function useCommentDraft(subject: TriageItemRef): CommentDraft {
  const queryClient = useQueryClient()
  const key = `${useViewer()?.id} ${triageKey(subject)}`
  const draft = useConsoleStore((s) => s.drafts[key] ?? '')
  useEffect(() => useConsoleStore.getState().restoreDrafts(), [])

  const post = useCallback(() => {
    const { drafts, flashFailure, setDraft } = useConsoleStore.getState()
    const body = drafts[key]?.trim()
    if (!body) return
    setDraft(key, '')
    postTriageComment(subject, body)
      .then(() =>
        queryClient.invalidateQueries({ queryKey: triageActivityQuery(subject).queryKey }),
      )
      .catch((error: unknown) => {
        setDraft(key, withUnposted(body, useConsoleStore.getState().drafts[key]))
        flashFailure(`Comment not posted: ${failureReason(error)} Your draft is back.`)
      })
  }, [subject, key, queryClient])

  return {
    draft,
    setDraft: (next) => useConsoleStore.getState().setDraft(key, next),
    post,
  }
}
