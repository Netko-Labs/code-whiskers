import { SettingRow } from '@/components/shared/page'
import type { SettingFieldProps } from './lib'

/** A setting you can change. Every control starts on the same column, with its caption under it. */
export function SettingField({
  id,
  label,
  description,
  caption,
  error,
  children,
}: SettingFieldProps) {
  return (
    <SettingRow label={label} description={description} htmlFor={id} className="px-0">
      <div className="flex w-full flex-col gap-1 sm:w-64">
        {children}
        {error ? (
          <p
            id={`${id}-error`}
            role="alert"
            className="m-0 animate-enter text-2xs text-severity-error-ink"
          >
            {error}
          </p>
        ) : (
          caption && <p className="m-0 text-2xs text-muted-foreground">{caption}</p>
        )}
      </div>
    </SettingRow>
  )
}
