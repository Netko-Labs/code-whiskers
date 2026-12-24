import { Button } from '@code-whiskers/ui/components/button'
import { EmptyState } from '@/components/shared/empty-state'
import { EXAMPLE_NOTE, KIND_META, type MemoryEmptyProps } from '../lib'

/** What a note looks like, and the way to make it the first. */
export function MemoryEmpty({ onWrite }: MemoryEmptyProps) {
  return (
    <EmptyState
      title="No notes about your code"
      description="Tell Whiskers what a new reviewer should know: rules that must hold, things not to flag, how the code works. It also writes down what it learns from reviews."
      action={
        <Button size="sm" onClick={() => onWrite()}>
          Add a note
        </Button>
      }
      secondary={
        <Button size="sm" variant="outline" onClick={() => onWrite(EXAMPLE_NOTE)}>
          Start from the example
        </Button>
      }
    >
      <figure className="m-0 mt-2 flex w-full max-w-[440px] flex-col gap-1.5 rounded-xl border border-border bg-card px-4 py-3 text-left">
        <figcaption className="text-2xs text-muted-foreground">
          <span className="font-medium text-foreground">{KIND_META[EXAMPLE_NOTE.kind].label}</span>
          <span className="ml-2">{KIND_META[EXAMPLE_NOTE.kind].hint}</span>
        </figcaption>
        <blockquote className="m-0 text-pretty text-foreground text-ui">
          {EXAMPLE_NOTE.body}
        </blockquote>
        <code className="font-mono text-2xs text-muted-foreground">{EXAMPLE_NOTE.paths}</code>
      </figure>
    </EmptyState>
  )
}
