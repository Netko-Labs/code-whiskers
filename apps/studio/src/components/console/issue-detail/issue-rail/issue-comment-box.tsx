import { Button } from '@code-whiskers/ui/components/button'
import { Textarea } from '@code-whiskers/ui/components/textarea'
import type { KeyboardEvent } from 'react'
import { DRAFT_HINT } from '../../shared/console-data'
import { type IssueCommentBoxProps, useCommentDraft } from '../lib'

/** One line until there is something to say. */
export function IssueCommentBox({ issue }: IssueCommentBoxProps) {
  const { draft, setDraft, post } = useCommentDraft(issue)
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return
    event.preventDefault()
    post()
  }

  return (
    <div className="flex flex-col gap-2">
      <Textarea
        aria-label="Comment on this issue"
        placeholder="Write a comment"
        rows={1}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        className="min-h-9 resize-none md:text-ui"
      />
      {draft.trim() && (
        <div className="flex animate-enter items-center justify-between gap-3">
          <span className="text-2xs text-muted-foreground">{DRAFT_HINT}</span>
          <Button size="sm" onClick={post}>
            Comment
          </Button>
        </div>
      )}
    </div>
  )
}
