import { Button } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { PatternSamples, patternFilter } from '../../../shared/log-pattern'
import { PATTERN_INDENT, type PatternRowDetailProps } from './lib'

/** The newest lines of the shape as they were written, and the way to all of them. */
export function PatternRowDetail({ pattern, explorer }: PatternRowDetailProps) {
  const filter = patternFilter({ ...pattern, sample: pattern.samples[0]?.message })
  return (
    <div className={cn('flex flex-col gap-3 pb-4 @max-2xl/list:pl-gutter', PATTERN_INDENT)}>
      <PatternSamples samples={pattern.samples} />
      <span>
        <Button
          size="sm"
          variant="outline"
          onClick={() => explorer.update({ ...filter, view: undefined })}
        >
          {filter.q ? 'Show these lines' : 'Show lines from this service'}
        </Button>
      </span>
    </div>
  )
}
