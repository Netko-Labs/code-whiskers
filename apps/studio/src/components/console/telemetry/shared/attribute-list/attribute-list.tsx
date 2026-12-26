import { cn } from '@code-whiskers/ui/lib/utils'
import { Fragment } from 'react'
import { type AttributeListProps, attributeEntries, nameParts } from './lib'

/** Every attribute in full: names in a quiet margin, values in the reader's ink. */
export function AttributeList({ attributes, onPick, pickLabel }: AttributeListProps) {
  const room = cn('py-0.5', onPick && 'pointer-coarse:py-2.5')
  return (
    <dl className="m-0 grid grid-cols-[fit-content(45%)_minmax(0,1fr)] gap-x-4 font-mono text-xs leading-5">
      {attributeEntries(attributes).map(({ key, value, isLong, isPickable }) => (
        <div
          key={key}
          className={cn('col-span-2 grid', isLong ? 'gap-1 py-1' : 'grid-cols-subgrid')}
        >
          <dt className={cn('min-w-0 break-words text-muted-foreground', room)}>
            {nameParts(key).map((part, index) => (
              <Fragment key={index}>
                {part}
                <wbr />
              </Fragment>
            ))}
          </dt>
          <dd className="m-0 min-w-0 text-foreground">
            {isLong ? (
              <pre
                // Scrollable, so it has to be reachable without a pointer.
                // biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll container needs focus to scroll
                tabIndex={0}
                className="focus-ring m-0 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-surface-subtle px-2.5 py-1.5"
              >
                {value}
              </pre>
            ) : onPick && isPickable ? (
              <button
                type="button"
                title={`${pickLabel} ${key}: ${value}`}
                onClick={() => onPick(key, value)}
                className="focus-ring -mx-1 max-w-full break-words rounded-sm px-1 py-0.5 pointer-coarse:py-2.5 text-left underline decoration-transparent underline-offset-2 transition-colors hover:bg-surface-hover hover:decoration-current"
              >
                {value}
              </button>
            ) : (
              <span className={cn('block break-words', room)}>{value}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}
