import { StateRing } from '@/components/shared/status'
import { shortRelease } from '../../shared/issue-lifecycle'
import { markLabelOf, type TimelineMarksProps } from '../lib'

/** Half of one mark with the gap beside it, in pixels. */
const HALF_MARK = 7

/** A diamond where the issue was first seen in a release, a ring where it was resolved or returned. */
export function TimelineMarks({ buckets }: TimelineMarksProps) {
  return (
    <>
      <span aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-rule-soft" />
      {buckets.map((bucket, index) => {
        const { releases, moments } = bucket
        const label = releases.length > 0 ? markLabelOf(buckets, index) : null
        const newest = releases.at(-1)
        const edge = label?.side === 'right' ? 'left' : 'right'
        return (
          <span
            key={bucket.at.getTime()}
            className="relative flex items-center justify-center gap-0.5"
          >
            {newest && (
              <span
                aria-hidden
                className="size-2 shrink-0 rotate-45 rounded-[1.5px] bg-foreground"
              />
            )}
            {moments.map(({ what, ring }) => (
              <span key={what} className="relative shrink-0 rounded-full bg-background">
                <StateRing {...ring} size="sm" />
              </span>
            ))}
            {newest && label && (
              <span
                style={{
                  maxWidth: `${label.columns * 100}%`,
                  [edge]: `calc(50% + ${HALF_MARK * (1 + moments.length)}px)`,
                }}
                className="absolute z-1 truncate bg-background px-1.5 font-mono text-[10px] text-body"
              >
                {shortRelease(newest)}
                {releases.length > 1 && ` +${releases.length - 1}`}
              </span>
            )}
          </span>
        )
      })}
    </>
  )
}
