import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { Spinner } from '@code-whiskers/ui/components/spinner'
import { IconRefresh } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { SetupLink } from '../../../shared/setup-checklist'
import type { NextStepsProps } from './lib'

/** What gets it read again: reviews turned on, what failed set right, or simply another run. */
export function NextSteps({ thread, steps, rerun }: NextStepsProps) {
  const { isResumeOffered, remedy } = steps

  return (
    <>
      {isResumeOffered && (
        <Link
          to="/console/repositories"
          search={{ q: thread.target.repo }}
          className={buttonVariants({ size: 'sm', variant: 'outline' })}
        >
          Turn on reviews
        </Link>
      )}
      {remedy && (
        <SetupLink
          link={remedy.link}
          className={buttonVariants({ size: 'sm', variant: 'outline' })}
        >
          {remedy.action}
        </SetupLink>
      )}
      {steps.rerun && (
        <Button
          size="sm"
          variant={steps.rerun.isPrimary ? 'default' : 'outline'}
          onClick={rerun.ask}
          disabled={rerun.isAsking}
        >
          {rerun.isAsking ? <Spinner /> : <IconRefresh stroke={1.75} />}
          {steps.rerun.label}
        </Button>
      )}
    </>
  )
}
