import { cn } from '@code-whiskers/ui/lib/utils'
import { Section } from '@/components/shared/page'
import { type IssueSpreadProps, spreadOf } from '../lib'
import { WrappedName } from '../shared/wrapped-name'
import { SpreadRow } from './spread-row'

/** What differs between the events, then what never does: the second is often where to look. */
export function IssueSpread({ detail }: IssueSpreadProps) {
  const { varied, constant } = spreadOf(detail)
  if (varied.length + constant.length === 0) return null

  return (
    <Section title="Across recent events">
      {varied.length > 0 && (
        <dl className="m-0 flex flex-col gap-3.5">
          {varied.map((row) => (
            <SpreadRow key={row.key} row={row} />
          ))}
        </dl>
      )}
      {constant.length > 0 && (
        <div className={cn('flex flex-col gap-1', varied.length > 0 && 'mt-1.5')}>
          {varied.length > 0 && (
            <h3 className="m-0 border-rule-soft border-t pt-3 font-medium text-2xs text-muted-foreground">
              The same every time
            </h3>
          )}
          <dl className="m-0 flex flex-col gap-1">
            {constant.map(({ key, value }) => (
              <div key={key} className="grid grid-cols-[112px_1fr] gap-x-3 leading-5">
                <dt className="font-mono text-muted-foreground text-xs leading-5">
                  <WrappedName name={key} />
                </dt>
                <dd className="m-0 min-w-0 font-mono text-foreground text-xs leading-5 wrap-anywhere">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Section>
  )
}
