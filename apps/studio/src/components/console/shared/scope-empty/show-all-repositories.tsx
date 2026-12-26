import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { useConsoleScope } from '../console-scope'
import type { ShowAllRepositoriesProps } from './types'

/**
 * One step out of what narrows the page, which stays, with the rest of its address: a repository
 * first, and the organization once nothing narrower is on.
 */
export function ShowAllRepositories({ scope, size = 'sm' }: ShowAllRepositoriesProps) {
  const current = useConsoleScope()
  const { organization } = scope ?? current
  const wider = organization ? { org: undefined } : { scope: undefined }

  return (
    <Link
      to="."
      search={(previous) => ({ ...previous, ...wider })}
      activeOptions={{ exact: true }}
      className={buttonVariants({ size, variant: 'outline' })}
    >
      {organization ? 'Show all organizations' : 'Show all repositories'}
    </Link>
  )
}
