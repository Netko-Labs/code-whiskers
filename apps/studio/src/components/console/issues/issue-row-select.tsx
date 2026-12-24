import { Checkbox } from '@code-whiskers/ui/components/checkbox'
import { cn } from '@code-whiskers/ui/lib/utils'
import type { IssueRowSelectProps } from './lib'

/**
 * Laid over the row beside its link: in the gutter of a wide list, in the ring's place in a narrow
 * one. Without hover it waits for "Select issues", and then the whole row is the target.
 */
export function IssueRowSelect({ issue, isChecked, isSelecting, onToggle }: IssueRowSelectProps) {
  return (
    <>
      {isSelecting && (
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          onClick={() => onToggle(issue.id, false)}
          className="absolute inset-0 z-[1] hidden [@media(hover:none)]:block"
        />
      )}
      <Checkbox
        aria-label={`Select ${issue.title}`}
        tabIndex={-1}
        checked={isChecked}
        // A range is picked with shift, and the browser would select the text between as well.
        onMouseDown={(event) => event.shiftKey && event.preventDefault()}
        onClick={(event) => {
          onToggle(issue.id, event.shiftKey)
          event.currentTarget.parentElement?.querySelector('a')?.focus({ preventScroll: true })
        }}
        className={cn(
          'absolute top-2.5 left-[calc((var(--gutter)-1rem)/2)] z-[2] transition-opacity duration-fast @max-2xl/list:left-gutter',
          !isSelecting && 'opacity-0 group-hover/item:opacity-100 [@media(hover:none)]:hidden',
        )}
      />
    </>
  )
}
