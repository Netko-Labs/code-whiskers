import { Link } from '@tanstack/react-router'
import type { CrumbLinkProps } from './lib'

/** A crumb names either a section or a plain path; both end in one link. */
export function CrumbLink({ crumb, ...props }: CrumbLinkProps) {
  return crumb.section ? (
    <Link to="/console/$section" params={{ section: crumb.section }} {...props} />
  ) : (
    <Link to={crumb.to} {...props} />
  )
}
