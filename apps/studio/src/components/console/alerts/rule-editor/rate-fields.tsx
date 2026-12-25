import { Input } from '@code-whiskers/ui/components/input'
import { NativeSelect, NativeSelectOption } from '@code-whiskers/ui/components/native-select'
import { cn } from '@code-whiskers/ui/lib/utils'
import { WayOn } from '@/components/shared/text-link'
import { EVIDENCE_FIELD, FieldProblem } from '../../shared/form-field'
import { spellMinutes } from '../shared/rule-copy'
import { type StepProps, unreachableReason, useErrorLimit, windowOptions } from './lib'

/** How much is too much, right under the trigger it belongs to. */
export function RateFields({ model }: StepProps) {
  const { draft, dispatch, problems } = model
  const unreachable = unreachableReason(draft, useErrorLimit())
  return (
    <div className="flex animate-enter-up flex-col gap-1.5 pt-1 pb-2 pl-7">
      <div className="flex flex-wrap items-center gap-2 text-ui">
        <Input
          inputMode="numeric"
          autoComplete="off"
          aria-label={draft.triggers.includes('error_rate') ? 'Errors' : 'Events'}
          aria-invalid={problems.threshold ? true : undefined}
          aria-describedby={problems.threshold || unreachable ? 'rule-threshold-note' : undefined}
          value={draft.threshold}
          onChange={(event) => dispatch({ kind: 'set', patch: { threshold: event.target.value } })}
          className={cn(EVIDENCE_FIELD, 'h-control-sm w-20 text-right tabular-nums')}
        />
        <span className="text-muted-foreground">
          {draft.triggers.includes('error_rate') ? 'errors' : 'events'} in
        </span>
        <NativeSelect
          size="sm"
          aria-label="Time window"
          value={String(draft.windowMinutes)}
          onChange={(event) =>
            dispatch({ kind: 'set', patch: { windowMinutes: Number(event.target.value) } })
          }
        >
          {windowOptions(draft.windowMinutes).map((minutes) => (
            <NativeSelectOption key={minutes} value={String(minutes)}>
              {spellMinutes(minutes)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {problems.threshold && (
        <FieldProblem id="rule-threshold-note">{problems.threshold}</FieldProblem>
      )}
      {unreachable && (
        <p className="m-0 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-2xs">
          <span id="rule-threshold-note" className="text-pretty text-severity-warning-ink">
            {unreachable}
          </span>
          <WayOn to="/console/settings/general" hash="limits">
            Change the limit
          </WayOn>
        </p>
      )}
    </div>
  )
}
