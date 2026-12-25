import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { NOT_FOUND_DESCRIPTION, NOT_FOUND_TITLE } from '@/components/core/root'
import { EmptyState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { useTabName } from '../console-topbar'

/** An address under `/console` that no page answers; the top bar shows which one it was. */
export function PageNotFound() {
  useTabName(NOT_FOUND_TITLE)

  return (
    <Page>
      <EmptyState
        isPageTitle
        expression="sleeping"
        title={NOT_FOUND_TITLE}
        description={NOT_FOUND_DESCRIPTION}
        action={
          <Link
            to="/console/overview"
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            Go to the overview
          </Link>
        }
      />
    </Page>
  )
}
