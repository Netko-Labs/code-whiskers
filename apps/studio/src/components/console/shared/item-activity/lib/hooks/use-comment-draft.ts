import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import {
  postTriageComment,
  type TriageItemRef,
  triageActivityQuery,
} from '@/integrations/studio-api'
import { useConsoleStore } from '../../../../use-console-store'
import { triageKey } from '../../../console-data'
import type { CommentDraft } from '../types'
import { withUnposted } from '../utils'

/** The draft outlives a look at something else, and comes back when a post fails. */
export function useCommentDraft(subject: TriageItemRef): CommentDraft {
  const queryClient = useQueryClient()
  const key = triageKey(subject)
  const draft = useConsoleStore((s) => s.drafts[key] ?? '')

  const post = useCallback(() => {
    const { drafts, flashFailure, setDraft } = useConsoleStore.getState()
    const body = drafts[key]?.trim()
    if (!body) return
    setDraft(key, '')
    postTriageComment(subject, body)
      .then(() =>
        queryClient.invalidateQueries({ queryKey: triageActivityQuery(subject).queryKey }),
      )
      .catch(() => {
        setDraft(key, withUnposted(body, useConsoleStore.getState().drafts[key]))
        flashFailure('Comment not posted. Your draft is back')
      })
  }, [subject, key, queryClient])

  return {
    draft,
    setDraft: (next) => useConsoleStore.getState().setDraft(key, next),
    post,
  }
}
