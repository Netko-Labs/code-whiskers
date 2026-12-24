import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from './empty-state'
import { NOT_FOUND_REASON, type NotFoundProps } from './lib'

/** The page of one thing when that thing is not there, which is not the same as not loading. */
export function NotFound({
  noun,
  description = NOT_FOUND_REASON,
  back,
  isPageTitle = true,
}: NotFoundProps) {
  return (
    <EmptyState
      isPageTitle={isPageTitle}
      expression="confused"
      title={`${noun} not found`}
      description={description}
      action={
        back && (
          <Link
            to={back.to}
            activeOptions={{ exact: true }}
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            {back.label}
          </Link>
        )
      }
    />
  )
}
