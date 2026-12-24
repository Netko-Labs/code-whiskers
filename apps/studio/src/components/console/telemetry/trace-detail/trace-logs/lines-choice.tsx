import { Segmented } from '@/components/shared/toolbar'
import type { LinesChoiceProps } from './lib'

/** Whose lines: the whole trace's, or only those the selected span wrote. */
export function LinesChoice({ isOnlySpan, onChange, ofTrace, ofSpan }: LinesChoiceProps) {
  return (
    <Segmented
      label="Lines"
      value={isOnlySpan ? 'span' : 'trace'}
      options={[
        { value: 'trace', label: 'Whole trace', count: ofTrace },
        { value: 'span', label: 'Selected span', count: ofSpan },
      ]}
      onValueChange={(lines) => onChange(lines === 'span')}
    />
  )
}
