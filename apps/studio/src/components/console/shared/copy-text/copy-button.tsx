import { Button } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconCheck, IconCopy } from '@tabler/icons-react'
import { useCopy } from './hooks/use-copy'
import type { CopyButtonProps } from './types'

/** Its icon turns into a check where it was pressed: nothing moves, and no toast repeats it. */
export function CopyButton({ value, what, label, size = 'xs', className }: CopyButtonProps) {
  const { isCopied, copy } = useCopy(value)
  const Icon = isCopied ? IconCheck : IconCopy

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size={label ? size : `icon-${size}`}
        aria-label={`${label ?? 'Copy'}: ${what}`}
        title={label ? undefined : 'Copy'}
        onClick={copy}
        className={cn(isCopied ? 'text-foreground' : 'text-muted-foreground', className)}
      >
        <Icon stroke={isCopied ? 2.5 : 1.75} />
        {label}
      </Button>
      <span role="status" className="sr-only">
        {isCopied && 'Copied'}
      </span>
    </>
  )
}
