import { Button } from '@code-whiskers/ui/components/button'
import { Textarea } from '@code-whiskers/ui/components/textarea'
import { type KeyboardEvent, type MouseEvent, useRef } from 'react'
import { DRAFT_HINT } from '../console-data'
import { type CommentBoxProps, useCommentDraft } from './lib'

/** One line until there is something to say. */
export function CommentBox({ subject, noun }: CommentBoxProps) {
  const { draft, setDraft, post } = useCommentDraft(subject)
  const field = useRef<HTMLTextAreaElement>(null)
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return
    event.preventDefault()
    post()
  }
  // The button leaves with the draft. Not for a finger: the field would open its keyboard again.
  const onPress = ({ currentTarget }: MouseEvent) => {
    if (currentTarget.matches(':focus-visible')) field.current?.focus()
    post()
  }

  return (
    <div className="flex flex-col gap-2">
      <Textarea
        ref={field}
        aria-label={`Comment on this ${noun}`}
        placeholder="Write a comment"
        rows={1}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        className="min-h-9 resize-none"
      />
      {draft.trim() && (
        <div className="flex animate-enter items-center justify-between gap-3">
          <span className="text-2xs text-muted-foreground">{DRAFT_HINT}</span>
          <Button size="sm" onClick={onPress}>
            Comment
          </Button>
        </div>
      )}
    </div>
  )
}
