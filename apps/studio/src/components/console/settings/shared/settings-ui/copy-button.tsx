import { Button } from '@code-whiskers/ui/components/button'
import { IconCopy } from '@tabler/icons-react'
import { copyAndSay } from '../../../shared/copy-text'
import type { CopyButtonProps } from './lib'

export function CopyButton({ value, label, className }: CopyButtonProps) {
  return (
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      aria-label={`Copy ${label.toLowerCase()}`}
      title="Copy"
      className={className}
      onClick={() => copyAndSay(value, label)}
    >
      <IconCopy stroke={1.75} />
    </Button>
  )
}
