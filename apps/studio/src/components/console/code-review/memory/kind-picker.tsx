import { useId } from 'react'
import { KIND_META, KIND_ORDER, type KindPickerProps } from './lib'

/** The difference between kinds is what each does to a review, so every one says it. */
export function KindPicker({ value, onChange }: KindPickerProps) {
  const name = useId()

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 p-0 font-medium text-sm">What it does</legend>
      <div className="flex flex-col divide-y divide-rule-soft overflow-clip rounded-lg border border-border">
        {KIND_ORDER.map((kind) => (
          <label
            key={kind}
            className="flex cursor-pointer items-baseline gap-2.5 px-3 py-2 transition-colors duration-fast hover:bg-surface-hover has-checked:bg-surface-selected has-focus-visible:outline-2 has-focus-visible:outline-ring has-focus-visible:-outline-offset-2"
          >
            <input
              type="radio"
              name={name}
              value={kind}
              checked={kind === value}
              onChange={() => onChange(kind)}
              className="translate-y-0.5 accent-foreground outline-none"
            />
            <span className="w-20 shrink-0 font-medium text-foreground text-ui">
              {KIND_META[kind].label}
            </span>
            <span className="min-w-0 text-2xs text-muted-foreground">{KIND_META[kind].hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
