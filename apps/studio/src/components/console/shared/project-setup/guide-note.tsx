import type { GuideNoteProps } from './lib'

export function GuideNote({ term, children }: GuideNoteProps) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="m-0 font-medium text-foreground text-ui">{term}</dt>
      <dd className="m-0 text-pretty text-muted-foreground text-ui">{children}</dd>
    </div>
  )
}
