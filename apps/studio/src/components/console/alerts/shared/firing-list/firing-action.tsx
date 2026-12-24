import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { type FiringActionProps, isMissed, useFiringResend } from './lib'

/** Only on an alert someone still has not got, and only what can work: a rule with nobody to tell needs one first. */
export function FiringAction({ firing, isRuleShown, className }: FiringActionProps) {
  const { hasNobody, isUnderWay, resend } = useFiringResend(firing)
  if (!isMissed(firing) || (firing.isSending && !isUnderWay)) return null

  if (hasNobody) {
    // The rule's own page is where that link would lead.
    if (!isRuleShown) return null
    return (
      <Link
        to="/console/alerts/$ruleId"
        params={{ ruleId: firing.ruleId }}
        aria-label={`Choose a destination for ${firing.ruleName}`}
        className={cn(buttonVariants({ size: 'xs', variant: 'outline' }), className)}
      >
        Choose a destination
      </Link>
    )
  }
  return (
    <Button
      size="xs"
      variant="outline"
      disabled={isUnderWay}
      onClick={resend}
      aria-label={`Send again: ${firing.title}`}
      className={className}
    >
      {isUnderWay ? 'Sending…' : 'Send again'}
    </Button>
  )
}
