import { SEGMENT, SEGMENTED } from '@/components/shared/toolbar'
import type { LinesChoiceProps } from './lib'

/** Whose lines: the whole trace's, or only those the selected span wrote. */
export function LinesChoice({ isOnlySpan, onChange, ofTrace, ofSpan }: LinesChoiceProps) {
  const choices = [
    { label: 'Whole trace', count: ofTrace, isSpan: false },
    { label: 'Selected span', count: ofSpan, isSpan: true },
  ]

  return (
    <div role="group" aria-label="Lines" className={SEGMENTED}>
      {choices.map(({ label, count, isSpan }) => (
        <button
          type="button"
          key={label}
          aria-current={isSpan === isOnlySpan ? 'true' : undefined}
          onClick={() => onChange(isSpan)}
          className={SEGMENT}
        >
          {label}
          {count && (
            <span className="font-mono font-normal text-muted-foreground tabular-nums">
              {count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
