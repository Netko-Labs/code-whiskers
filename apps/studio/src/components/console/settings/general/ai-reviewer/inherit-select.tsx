import { NativeSelect, NativeSelectOption } from '@code-whiskers/ui/components/native-select'
import { cn } from '@code-whiskers/ui/lib/utils'
import type { InheritSelectProps } from './lib'

/** A choice that may be left to the worker; grey while it is, like an empty input's placeholder. */
export function InheritSelect({
  id,
  value,
  inherited,
  options,
  onValueChange,
}: InheritSelectProps) {
  return (
    <NativeSelect
      id={id}
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      className={cn('w-full md:[&>select]:text-ui', !value && '[&>select]:text-muted-foreground')}
    >
      <NativeSelectOption value="">
        {inherited ? `Inherit: ${inherited}` : 'Inherit'}
      </NativeSelectOption>
      {options.map((option) => (
        <NativeSelectOption key={option.value} value={option.value}>
          {option.label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  )
}
