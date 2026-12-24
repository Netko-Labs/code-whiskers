import { cn } from '@code-whiskers/ui/lib/utils'
import { isUnbroken, partInk, type RuleSentenceProps } from './lib'

/** A rule read out loud: its own choices stand out from the words every rule shares. */
export function RuleSentence({ parts, isQuiet = false, className }: RuleSentenceProps) {
  return (
    <span className={className}>
      {parts.map((part, index) => (
        <span
          key={`${index}-${part.text}`}
          className={cn(partInk(part, isQuiet), isUnbroken(part) && 'whitespace-nowrap')}
        >
          {part.text}
        </span>
      ))}
    </span>
  )
}
