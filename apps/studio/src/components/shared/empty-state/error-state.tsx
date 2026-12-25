import { use } from 'react'
import { EmptyState } from './empty-state'
import { ErrorDescription, type ErrorStateProps } from './lib'
import { RetryButton } from './retry-button'
import { SaysWhy } from './says-why'

/** Says why in the words of whoever knows, `ErrorDescription`, unless the page knows better. */
export function ErrorState({ title, description, onRetry, isPageTitle }: ErrorStateProps) {
  const { text, canRetry } = use(ErrorDescription)

  return (
    <EmptyState
      expression="confused"
      title={title}
      description={description ?? <SaysWhy>{text}</SaysWhy>}
      isPageTitle={isPageTitle}
      action={onRetry && (description || canRetry) && <RetryButton onRetry={onRetry} />}
    />
  )
}
