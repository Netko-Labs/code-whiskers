import { Button } from '@code-whiskers/ui/components/button'
import { useNavigate } from '@tanstack/react-router'
import { useConsoleScope } from '../console-scope'

/**
 * One step out of what narrows the page, which stays, with the rest of its address: a repository
 * first, and the organization once nothing narrower is on.
 */
export function ShowAllRepositories() {
  const { organization } = useConsoleScope()
  const navigate = useNavigate()
  const wider = organization ? { org: undefined } : { scope: undefined }

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => void navigate({ to: '.', search: (previous) => ({ ...previous, ...wider }) })}
    >
      {organization ? 'Show all organizations' : 'Show all repositories'}
    </Button>
  )
}
