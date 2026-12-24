import { FieldLegend, FieldSet } from '@code-whiskers/ui/components/field'
import { useId } from 'react'
import type { ChoiceFieldProps } from './types'

/** For options that need a line each to tell them apart; plain words are a `Segmented`. */
export function ChoiceField<T extends string>({
  label,
  value,
  options,
  onValueChange,
}: ChoiceFieldProps<T>) {
  const name = useId()

  return (
    <FieldSet className="m-0 min-w-0 gap-0 border-0 p-0">
      <FieldLegend variant="label" className="mb-2 p-0 leading-snug">
        {label}
      </FieldLegend>
      <div className="grid grid-cols-[auto_1fr] overflow-clip rounded-lg border border-border sm:grid-cols-[auto_auto_1fr]">
        {options.map((option) => (
          <label
            key={option.value}
            className="col-span-full grid cursor-pointer grid-cols-subgrid items-baseline gap-x-2.5 border-rule-soft px-3 py-2 transition-colors duration-fast not-last:border-b hover:bg-surface-hover has-checked:bg-surface-selected has-focus-visible:outline-2 has-focus-visible:outline-ring has-focus-visible:-outline-offset-2"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onValueChange(option.value)}
              className="translate-y-0.5 accent-foreground outline-none"
            />
            <span className="font-medium text-foreground text-ui sm:pr-2">{option.label}</span>
            <span className="min-w-0 text-pretty text-2xs text-muted-foreground max-sm:col-start-2">
              {option.hint}
            </span>
          </label>
        ))}
      </div>
    </FieldSet>
  )
}
