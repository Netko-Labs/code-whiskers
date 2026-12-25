import { Button } from '@code-whiskers/ui/components/button'
import { use } from 'react'
import { EmptyState } from './empty-state'
import { ErrorDescription, type ErrorStateProps, RETRY_LABEL } from './lib'
import { SaysWhy } from './says-why'

/** Says why in the words of whoever knows, `ErrorDescription`, unless the page knows better. */
export function ErrorState({ title, description, onRetry, isPageTitle }: ErrorStateProps) {
  const reason = use(ErrorDescription)

  return (
    <EmptyState
      expression="confused"
      title={title}
      description={description ?? <SaysWhy>{reason}</SaysWhy>}
      isPageTitle={isPageTitle}
      action={
        onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            {RETRY_LABEL}
          </Button>
        )
      }
    />
  )
}
