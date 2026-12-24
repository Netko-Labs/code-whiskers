import type { ReactElement, ReactNode } from 'react'

export type FormFieldProps = {
  id: string
  label: string
  /** The label stands elsewhere on the page; only screen readers need it here. */
  isLabelHidden?: boolean
  hint?: ReactNode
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

export type Choice<T extends string> = {
  value: T
  label: string
  /** What choosing it does, in one line. */
  hint: ReactNode
}

export type ChoiceFieldProps<T extends string> = {
  label: string
  value: T
  options: Choice<T>[]
  onValueChange: (value: T) => void
}
