import type { SettingsRowsProps } from './lib'

/** Named rows. A row that goes away leaves the focus here (`ConfirmAction`). */
export function SettingsRows({ label, children }: SettingsRowsProps) {
  return (
    <ul
      aria-label={label}
      tabIndex={-1}
      className="focus-ring m-0 flex list-none flex-col rounded-sm p-0"
    >
      {children}
    </ul>
  )
}
