import { Button, buttonVariants } from '@code-whiskers/ui/components/button'
import { Spinner } from '@code-whiskers/ui/components/spinner'
import { IconArrowUpRight, IconRefresh } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { pullRequestUrl } from '@/shared/github-url'
import { SetupLink } from '../../../shared/setup-checklist'
import type { ReviewActionsProps } from '../lib'

export function ReviewActions({ thread, steps, rerun }: ReviewActionsProps) {
  const { github, isResumeOffered, remedy } = steps
  const { slug, target } = thread

  return (
    <>
      {isResumeOffered && (
        <Link
          to="/console/repositories"
          search={{ q: target.repo }}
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
      <a
        href={pullRequestUrl(slug, target.prNumber)}
        target="_blank"
        rel="noreferrer"
        className={buttonVariants({
          size: 'sm',
          variant: github.isPrimary ? 'default' : 'outline',
        })}
      >
        {github.label}
        <IconArrowUpRight stroke={1.75} />
      </a>
    </>
  )
}
