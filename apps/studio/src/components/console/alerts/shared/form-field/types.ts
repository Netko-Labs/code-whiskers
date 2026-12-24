import type { ReactElement } from 'react'

export type FormFieldProps = {
  id: string
  label: string
  /** The label stands elsewhere on the page; only screen readers need it here. */
  isLabelHidden?: boolean
  hint?: string
  /** Replaces the hint: what is missing or wrong, in the field it is missing from. */
  problem?: string
  className?: string
  children: ReactElement<{
    id?: string
    'aria-invalid'?: boolean
    'aria-describedby'?: string
  }>
}

export type FieldProblemProps = {
  id?: string
  children: string
}
