import { Button } from '@code-whiskers/ui/components/button'
import { Input } from '@code-whiskers/ui/components/input'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconCheck } from '@tabler/icons-react'
import { useId } from 'react'
import { countOf } from '@/components/shared/stats'
import { EVIDENCE_FIELD } from '../../../shared/form-field'
import { isPinned, presetsWithin } from '../telemetry-time'
import { type RangeChoicesProps, useRangeForm, useRetentionDays } from './lib'

const ENDS = [
  { end: 'from', label: 'From' },
  { end: 'to', label: 'To' },
] as const

export function RangeChoices(props: RangeChoicesProps) {
  const { search, fallback, onPick } = props
  const retentionDays = useRetentionDays()
  const form = useRangeForm(props, retentionDays)
  const id = useId()
  const current = isPinned(search) ? null : (search.range ?? fallback)

  return (
    <>
      <div className="flex flex-col">
        {presetsWithin(retentionDays).map((preset) => (
          <button
            type="button"
            key={preset.key}
            aria-current={preset.key === current ? 'true' : undefined}
            onClick={() => onPick({ range: preset.key, from: undefined, to: undefined })}
            className="focus-ring-inset flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-ui pointer-coarse:py-2.5 transition-colors hover:bg-surface-hover"
          >
            <span className="flex-1">{preset.label}</span>
            <IconCheck className={cn('size-3.5', preset.key !== current && 'invisible')} />
          </button>
        ))}
      </div>
      <form
        className="mt-1.5 flex flex-col gap-2 border-border border-t px-2 pt-2.5 pb-1.5"
        onSubmit={(event) => {
          event.preventDefault()
          form.submit()
        }}
      >
        {ENDS.map(({ end, label }) => (
          <label key={end} className="grid grid-cols-[36px_1fr] items-center gap-2 text-2xs">
            <span className="text-muted-foreground">{label}</span>
            <Input
              type="datetime-local"
              value={form.draft[end]}
              aria-invalid={form.error ? true : undefined}
              aria-describedby={form.error ? `${id}-error` : undefined}
              onChange={(event) => form.setEnd(end, event.target.value)}
              className={cn(
                EVIDENCE_FIELD,
                'scheme-light dark:scheme-dark h-control-sm rounded-md px-2 tabular-nums',
              )}
            />
          </label>
        ))}
        {form.error && (
          <p
            id={`${id}-error`}
            role="alert"
            className="m-0 text-2xs text-severity-error-ink leading-4"
          >
            {form.error}
          </p>
        )}
        <div className="flex items-center justify-between gap-3 pt-0.5">
          <span className="text-2xs text-muted-foreground">
            Kept for {countOf(retentionDays, 'day')}
          </span>
          <Button type="submit" size="sm" variant="outline">
            Show range
          </Button>
        </div>
      </form>
    </>
  )
}
