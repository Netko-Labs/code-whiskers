import { IconArrowRight, IconArrowUpRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import type { SetupLinkProps } from './lib'

/** Opens where a step gets done; the arrow says when that is outside CodeWhiskers. */
export function SetupLink({ link, arrowClassName, children, ...props }: SetupLinkProps) {
  const arrow = { 'data-icon': 'inline-end', className: arrowClassName, stroke: 1.75 }
  if (link.kind === 'external') {
    return (
      <a href={link.href} target="_blank" rel="noreferrer" {...props}>
        {children}
        <IconArrowUpRight {...arrow} />
      </a>
    )
  }
  const words = (
    <>
      {children}
      <IconArrowRight {...arrow} />
    </>
  )
  if (link.kind === 'project') {
    return (
      <Link
        to="/console/projects/$projectId/setup"
        params={{ projectId: link.projectId }}
        {...props}
      >
        {words}
      </Link>
    )
  }
  if (link.kind === 'review') {
    return (
      <Link to="/console/reviews/$reviewId" params={{ reviewId: link.reviewId }} {...props}>
        {words}
      </Link>
    )
  }
  return (
    <Link to={link.path} hash={link.hash} {...props}>
      {words}
    </Link>
  )
}
