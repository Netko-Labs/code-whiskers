import { Link } from '@tanstack/react-router'
import type { CrumbLinkProps } from './lib'

/** The router calls a link to a page's parent current as well; a way up never is. */
export function CrumbLink({ crumb, ...props }: CrumbLinkProps) {
  return <Link to={crumb.to} activeOptions={{ exact: true }} {...props} />
}
