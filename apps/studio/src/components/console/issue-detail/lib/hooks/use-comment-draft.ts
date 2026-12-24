import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { postTriageComment, triageActivityQuery } from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { issueTriageRef } from '../../../shared/console-data'
import { useConsoleStore } from '../../../use-console-store'
import type { CommentDraft } from '../types'

/** The draft outlives a look at another issue, and comes back when a post fails. */
export function useCommentDraft(issue: WhiskersIssue): CommentDraft {
  const queryClient = useQueryClient()
  const draft = useConsoleStore((s) => s.drafts[issue.id] ?? '')

  const post = useCallback(() => {
    const { drafts, flash, setDraft } = useConsoleStore.getState()
    const body = drafts[issue.id]?.trim()
    if (!body) return
    const ref = issueTriageRef(issue)
    setDraft(issue.id, '')
    postTriageComment(ref, body)
      .then(() => queryClient.invalidateQueries({ queryKey: triageActivityQuery(ref).queryKey }))
      .catch(() => {
        setDraft(issue.id, body)
        flash('Comment not posted. Your draft is back')
      })
  }, [issue, queryClient])

  return {
    draft,
    setDraft: (next) => useConsoleStore.getState().setDraft(issue.id, next),
    post,
  }
}
