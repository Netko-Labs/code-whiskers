import { cn } from '@code-whiskers/ui/lib/utils'
import { SEGMENT, SEGMENTED } from '@/components/shared/toolbar'
import { PERIOD_NAMES, PERIODS, type PeriodPickerProps } from '../lib'

export function PeriodPicker({ period, onPeriod }: PeriodPickerProps) {
  return (
    <div role="radiogroup" aria-label="Time range" className={SEGMENTED}>
      {PERIODS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={value === period}
          title={`Show ${PERIOD_NAMES[value]}`}
          onClick={() => onPeriod(value)}
          className={cn(SEGMENT, 'font-mono tabular-nums')}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
