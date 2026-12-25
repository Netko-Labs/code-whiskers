import { cn } from '@code-whiskers/ui/lib/utils'
import { type CodeTextProps, toSpans } from './lib'
import { ProseSpans } from './prose-spans'

/** One line of prose with its `identifiers` set as evidence. */
export function CodeText({ children, dir, className }: CodeTextProps) {
  return (
    <span dir={dir} className={cn('break-words', className)}>
      <ProseSpans spans={toSpans(children, true)} />
    </span>
  )
}
