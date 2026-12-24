import { Link } from '@tanstack/react-router'
import { destinationOf, type SavedQueryLinkProps } from './lib'

/** Opens the view on the page it belongs to, with everything it was saved with. */
export function SavedQueryLink({ saved, className, children }: SavedQueryLinkProps) {
  const destination = destinationOf(saved)
  if (destination.section === 'live-logs') {
    return (
      <Link to="/console/live-logs" search={destination.search} className={className}>
        {children}
      </Link>
    )
  }
  if (destination.section === 'traces') {
    return (
      <Link to="/console/traces" search={destination.search} className={className}>
        {children}
      </Link>
    )
  }
  return (
    <Link
      to={destination.kind === 'regressions' ? '/console/regressions' : '/console/issues'}
      search={destination.search}
      className={className}
    >
      {children}
    </Link>
  )
}
