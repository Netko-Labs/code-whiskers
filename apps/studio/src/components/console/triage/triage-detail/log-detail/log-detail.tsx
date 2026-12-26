import { Link } from '@tanstack/react-router'
import { Section } from '@/components/shared/page'
import { INLINE_LINK, WayOn } from '@/components/shared/text-link'
import { PatternSamples } from '../../../shared/log-pattern'
import { logPatternSearch } from '../../../telemetry'
import type { LogDetailProps } from '../../lib'
import { LogHours } from './log-hours'

/** When it was logged and what it says; the explorer has every line of it. */
export function LogDetail({ pattern }: LogDetailProps) {
  const search = logPatternSearch(pattern)
  return (
    <>
      {pattern.issueId && (
        <p className="m-0 text-muted-foreground text-ui">
          These lines only repeat{' '}
          <Link
            to="/console/issues/$issueId"
            params={{ issueId: pattern.issueId }}
            className={INLINE_LINK}
          >
            an issue
          </Link>
          . What is decided there counts for them too.
        </p>
      )}
      <Section title="Last 24 hours">
        <LogHours values={pattern.hourly} />
      </Section>
      <Section
        title="Newest lines"
        actions={
          <WayOn to="/console/live-logs" search={search}>
            {search.q ? 'All of them' : 'Lines from this service'}
          </WayOn>
        }
      >
        <PatternSamples samples={pattern.samples} />
      </Section>
    </>
  )
}
