import { Link } from '@tanstack/react-router'
import type { SetupLinkProps } from './lib'

/** Opens where a step gets done; a step with nowhere to go yet stays text. */
export function SetupLink({ link, children, ...props }: SetupLinkProps) {
  if (link?.kind === 'project-setup') {
    return (
      <Link to="/console/projects/new" {...props}>
        {children}
      </Link>
    )
  }
  if (link?.kind === 'section') {
    return (
      <Link
        to="/console/$section"
        params={{ section: link.section }}
        search={{ tab: link.tab ?? 0 }}
        {...props}
      >
        {children}
      </Link>
    )
  }
  if (link?.kind === 'path') {
    return (
      <Link to={link.path} {...props}>
        {children}
      </Link>
    )
  }
  if (link?.kind === 'external') {
    return (
      <a href={link.href} target="_blank" rel="noreferrer" {...props}>
        {children}
      </a>
    )
  }
  return <span {...props}>{children}</span>
}
