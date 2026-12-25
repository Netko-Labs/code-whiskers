import { buttonVariants } from '@code-whiskers/ui/components/button'
import { IconArrowUpRight } from '@tabler/icons-react'
import { pullRequestUrl } from '@/shared/github-url'
import { NextSteps } from '../../shared/next-steps'
import type { ReviewActionsProps } from '../lib'

export function ReviewActions({ thread, steps, rerun }: ReviewActionsProps) {
  const { github } = steps
  const { slug, target } = thread

  return (
    <>
      <NextSteps thread={thread} steps={steps} rerun={rerun} />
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
