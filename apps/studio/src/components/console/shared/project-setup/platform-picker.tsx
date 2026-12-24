import { useId } from 'react'
import { PLATFORMS, type PlatformPickerProps } from './lib'

export function PlatformPicker({ value, onChange }: PlatformPickerProps) {
  const name = useId()

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2.5 p-0 font-semibold text-foreground text-ui">
        What does it run on?
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {PLATFORMS.map((platform) => (
          <label
            key={platform.id}
            className="relative flex h-control-sm cursor-pointer items-center rounded-full border border-border px-3 text-muted-foreground text-ui transition-colors duration-fast hover:bg-surface-hover hover:text-foreground has-checked:border-foreground/40 has-checked:bg-surface-selected has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-ring has-focus-visible:outline-offset-2"
          >
            <input
              type="radio"
              name={name}
              value={platform.id}
              checked={platform.id === value}
              onChange={() => onChange(platform.id)}
              className="sr-only"
            />
            {platform.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
