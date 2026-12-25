import { cn } from '@code-whiskers/ui/lib/utils'
import { useState } from 'react'
import { isLongText, type LongTextProps } from '../../lib'

const CLAMP = { 3: 'line-clamp-3', 6: 'line-clamp-6' }

/** As sent, line breaks and all; one that would push the rest off the screen starts folded. */
export function LongText({ children, lines = 6, className }: LongTextProps) {
  const [isOpen, setOpen] = useState(false)
  const isLong = isLongText(children, lines)
  if (!children) return null

  return (
    <>
      <span
        className={cn(
          'block whitespace-pre-wrap break-words text-body',
          isLong && !isOpen && CLAMP[lines],
          className,
        )}
      >
        {children}
      </span>
      {isLong && (
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setOpen(!isOpen)}
          className="focus-ring tap-area mt-1 rounded-sm text-muted-foreground transition-colors duration-fast hover:text-foreground"
        >
          {isOpen ? 'Show less' : 'Show all of it'}
        </button>
      )}
    </>
  )
}
