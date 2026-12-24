import { cn } from '@code-whiskers/ui/lib/utils'
import { SEGMENT, SEGMENTED } from '@/components/shared/toolbar'
import type { SegmentedProps } from './lib'

/** `SEGMENT` looks chosen by an attribute of the button itself; here a radio inside it says so. */
const RADIO_SEGMENT =
  'cursor-pointer has-checked:bg-background has-checked:text-foreground has-checked:shadow-raised has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 dark:has-checked:bg-surface-selected'

/** A choice between a few words that all fit on one line. The arrow keys move between them. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onValueChange,
}: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={SEGMENTED}>
      {options.map((option) => (
        <label key={option.value} className={cn(SEGMENT, RADIO_SEGMENT)}>
          <input
            type="radio"
            name={label}
            value={option.value}
            checked={option.value === value}
            onChange={() => onValueChange(option.value)}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}
