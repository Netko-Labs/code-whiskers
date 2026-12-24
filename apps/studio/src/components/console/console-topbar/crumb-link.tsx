import { Link } from '@tanstack/react-router'
import type { CrumbLinkProps } from './lib'

/** A crumb names either a section or a plain path; both end in one link. */
export function CrumbLink({ crumb, ...props }: CrumbLinkProps) {
  // The router calls a link to a page's parent current as well; a way up never is.
  const activeOptions = { exact: true }
  return crumb.section ? (
    <Link
      to="/console/$section"
      params={{ section: crumb.section }}
      activeOptions={activeOptions}
      {...props}
    />
  ) : (
    <Link to={crumb.to} activeOptions={activeOptions} {...props} />
  )
}
