import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { SEGMENT, SEGMENTED } from '@/components/shared/toolbar'
import { DEFAULT_RANGE, RANGE_OPTIONS } from '../lib'

/** A segmented control of links: the range lives in the URL, so a refresh or a share keeps it. */
export function OverviewRangePicker() {
  return (
    <nav aria-label="Time range" className={SEGMENTED}>
      {RANGE_OPTIONS.map((option) => (
        <Link
          key={option.value}
          to="/console/overview"
          search={(prev) => ({
            ...prev,
            range: option.value === DEFAULT_RANGE ? undefined : option.value,
          })}
          activeOptions={{ exact: true }}
          resetScroll={false}
          title={option.long}
          className={cn(SEGMENT, 'font-mono tabular-nums')}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  )
}
