import { cn } from '@code-whiskers/ui/lib/utils'
import { StateRing } from '@/components/shared/status'
import type { SettingsRowProps, SettingsRowRingProps, SettingsRowsProps } from './lib'

/** Named rows. A row that goes away leaves the focus here (`ConfirmAction`, `ConfirmDialog`). */
export function SettingsRows({ ref, label, children }: SettingsRowsProps) {
  return (
    <ul
      ref={ref}
      aria-label={label}
      tabIndex={-1}
      className="focus-ring m-0 flex list-none flex-col rounded-sm p-0"
    >
      {children}
    </ul>
  )
}

/** One of them: its mark, its name over what is known about it, what can be done with it. */
export function SettingsRow({ children, className }: SettingsRowProps) {
  return (
    <li
      className={cn(
        'flex items-center gap-3 border-rule-soft border-b py-3 last:border-b-0',
        className,
      )}
    >
      {children}
    </li>
  )
}

/** Its mark where that is a state: on the line of the name, as in a list. A face takes both lines. */
export function SettingsRowRing({ ring }: SettingsRowRingProps) {
  return (
    <span className="flex h-5 shrink-0 items-center self-start">
      <StateRing {...ring} label={undefined} />
    </span>
  )
}
