import { useCopy } from '../copy-text'
import type { CopyTextProps } from './lib'

export function CopyText({ value, label }: CopyTextProps) {
  const { isCopied, copy } = useCopy(value)

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`${isCopied ? 'Copied' : 'Copy'}: ${label}`}
      className="focus-ring shrink-0 rounded-sm text-2xs text-muted-foreground transition-colors duration-fast hover:text-foreground"
    >
      {isCopied ? 'Copied' : 'Copy'}
    </button>
  )
}
