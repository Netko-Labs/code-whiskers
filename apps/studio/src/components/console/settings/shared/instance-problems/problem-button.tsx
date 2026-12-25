import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { credentialFieldId } from '../../general/ai-reviewer'
import type { ProblemButtonProps } from './lib'

export function ProblemButton({ action, isChecking, onRecheck }: ProblemButtonProps) {
  if (action.kind === 'installations') {
    return (
      <Link
        to="/console/settings/github"
        className={cn(buttonVariants({ size: 'sm', variant: 'outline' }))}
      >
        Decide
      </Link>
    )
  }
  if (action.kind === 'key') {
    return (
      <Button
        size="sm"
        variant="outline"
        onClick={() => document.getElementById(credentialFieldId(action.name))?.focus()}
      >
        Add the key
      </Button>
    )
  }
  return (
    <Button size="sm" variant="outline" disabled={isChecking} onClick={onRecheck}>
      {isChecking ? 'Checking…' : 'Check again'}
    </Button>
  )
}
