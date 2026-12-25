import { cn } from '@code-whiskers/ui/lib/utils'
import { useState } from 'react'
import { firstShown, ShowMore } from '../../shared/show-more'
import { type FactRowsProps, FIRST_FACTS } from '../lib'
import { LongText } from '../shared/long-text'
import { WrappedName } from '../shared/wrapped-name'

/** Names and values wrap and are never cut: the end of a long one is often the part that matters. */
export function FactRows({ facts }: FactRowsProps) {
  const [isWhole, setWhole] = useState(false)
  const shown = isWhole ? facts : facts.slice(0, firstShown(facts.length, FIRST_FACTS))

  return (
    <div className="flex flex-col gap-1 pt-1.5 font-mono text-xs leading-5">
      <dl className="m-0 grid grid-cols-[15ch_minmax(0,1fr)] gap-x-4">
        {shown.map(({ label, value }) => (
          <div key={label} className="col-span-2 grid grid-cols-subgrid py-0.5">
            {label && (
              <dt className="text-muted-foreground">
                <WrappedName name={label} />
              </dt>
            )}
            <dd className={cn('m-0 min-w-0', !label && 'col-span-2')}>
              <LongText className="text-foreground wrap-anywhere">{value}</LongText>
            </dd>
          </div>
        ))}
      </dl>
      <ShowMore count={facts.length - shown.length} what="more" onShow={() => setWhole(true)} />
    </div>
  )
}
