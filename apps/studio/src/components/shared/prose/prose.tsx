import { cn } from '@code-whiskers/ui/lib/utils'
import { type ProseProps, toBlocks } from './lib'
import { ProseBlocks } from './prose-blocks'

/** Review text as it was meant: paragraphs, lists, code and links, never raw markdown. */
export function Prose({ children, className }: ProseProps) {
  return (
    <div
      className={cn(
        'flex max-w-[72ch] flex-col gap-2.5 break-words text-pretty text-ui',
        className,
      )}
    >
      <ProseBlocks blocks={toBlocks(children)} />
    </div>
  )
}
