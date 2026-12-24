import { FieldError } from '@code-whiskers/ui/components/field'
import type { FieldProblemProps } from './types'

export function FieldProblem({ id, children }: FieldProblemProps) {
  return (
    <FieldError id={id} className="text-2xs text-severity-error-ink">
      {children}
    </FieldError>
  )
}
