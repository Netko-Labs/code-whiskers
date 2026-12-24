import { SPREAD_SHADES, type SpreadRowProps } from '../lib'
import { WrappedName } from '../shared/wrapped-name'

/** One tag's values in the order of its bar. */
export function SpreadRow({ row }: SpreadRowProps) {
  const { key, shares } = row

  return (
    <div className="grid grid-cols-[112px_1fr] gap-x-3">
      <dt className="font-mono text-muted-foreground text-xs leading-5">
        <WrappedName name={key} />
      </dt>
      <dd className="m-0 flex min-w-0 flex-col gap-1.5 font-mono text-xs leading-5">
        <span className="flex flex-col">
          {shares.map(({ value, percent }) => (
            <span key={value} className="flex min-w-0 justify-between gap-2">
              <span className="truncate text-foreground" title={value}>
                {value}
              </span>
              <span className="shrink-0 text-muted-foreground tabular-nums">{percent}%</span>
            </span>
          ))}
        </span>
        <span aria-hidden className="flex h-[3px] gap-px overflow-hidden rounded-full">
          {shares.map(({ value, percent }, index) => (
            <span
              key={value}
              style={{ width: `${percent}%` }}
              className={SPREAD_SHADES[Math.min(index, SPREAD_SHADES.length - 1)]}
            />
          ))}
        </span>
      </dd>
    </div>
  )
}
