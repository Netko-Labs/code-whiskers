import { Button } from '@code-whiskers/ui/components/button'
import { useNavigate } from '@tanstack/react-router'

/** Leaves the scope and stays on the page, with the rest of its address. */
export function ShowAllRepositories() {
  const navigate = useNavigate()
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() =>
        void navigate({ to: '.', search: (previous) => ({ ...previous, scope: undefined }) })
      }
    >
      Show all repositories
    </Button>
  )
}
