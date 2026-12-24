import { Field, FieldDescription, FieldLabel } from '@code-whiskers/ui/components/field'
import { cn } from '@code-whiskers/ui/lib/utils'
import { cloneElement } from 'react'
import { FieldProblem } from './field-problem'
import type { FormFieldProps } from './types'

/** A label, the control, and under it either what it is for or what is wrong with it. */
export function FormField({
  id,
  label,
  isLabelHidden,
  hint,
  problem,
  className,
  children,
}: FormFieldProps) {
  const noteId = `${id}-note`
  return (
    <Field className={className}>
      <FieldLabel htmlFor={id} className={cn('text-ui', isLabelHidden && 'sr-only')}>
        {label}
      </FieldLabel>
      {cloneElement(children, {
        id,
        'aria-invalid': problem ? true : undefined,
        'aria-describedby': problem || hint ? noteId : undefined,
      })}
      {problem ? (
        <FieldProblem id={noteId}>{problem}</FieldProblem>
      ) : (
        hint && (
          <FieldDescription id={noteId} className="text-2xs">
            {hint}
          </FieldDescription>
        )
      )}
    </Field>
  )
}
