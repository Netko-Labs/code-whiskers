import { cn } from '@code-whiskers/ui/lib/utils'
import type { PatternTextProps } from './types'
import { patternParts } from './utils'
import { PLACEHOLDER_WORDS } from './values'

/** A pattern with the parts that vary dimmed; what each one stands for is one hover away. */
export function PatternText({ pattern }: PatternTextProps) {
  if (!pattern) return <span className="text-muted-foreground">no message</span>
  return patternParts(pattern).map((part, index) => (
    <span
      key={index}
      title={PLACEHOLDER_WORDS.get(part.text)}
      className={cn(part.isVariable && 'text-muted-foreground')}
    >
      {part.text}
    </span>
  ))
}
