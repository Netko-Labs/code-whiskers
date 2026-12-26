import { cn } from '@code-whiskers/ui/lib/utils'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { OutageSentence, useOutage } from '../../../shared/outage'
import {
  isSavable,
  type PreviewResultProps,
  quietReason,
  type RulePreviewProps,
  timesText,
} from './lib'
import { PreviewSkeleton } from './preview-skeleton'
import { RecentMatches } from './recent-matches'
import { WeekChart } from './week-chart'

/** While the week is counted again its last answer steps back, still readable. */
function PreviewResult({ preview, rule, isRecounting }: PreviewResultProps) {
  const { count, history, recent = [] } = preview
  const reason = count === 0 ? quietReason(preview, rule) : null
  return (
    <>
      <p
        role="status"
        aria-busy={isRecounting}
        className={cn(
          'm-0 text-pretty text-ui transition-colors duration-base',
          isRecounting && 'text-muted-foreground',
        )}
      >
        {count === 0 ? 'It would have stayed quiet.' : 'It would have fired '}
        {count > 0 && <span className="font-medium">{timesText(preview)}.</span>}{' '}
        {reason && <span className="text-muted-foreground">{reason}</span>}
      </p>
      {history && <WeekChart history={history} />}
      {recent.length > 0 && <RecentMatches matches={recent} total={preview} />}
    </>
  )
}

/** The rule run over the week that really happened, before anyone is told anything. */
export function RulePreview({ preview, rule }: RulePreviewProps) {
  const outage = useOutage()

  if (preview.status === 'idle') {
    return (
      <Section title="The last 7 days">
        <p className="m-0 text-muted-foreground text-ui">
          Finish the condition to see how often it would have fired.
        </p>
      </Section>
    )
  }
  if (preview.status === 'refused') {
    return (
      <Section title="The last 7 days">
        <LoadNote>This cannot be tried on what happened: {preview.reason}</LoadNote>
      </Section>
    )
  }
  if (preview.status === 'unavailable') {
    return (
      <Section title="The last 7 days">
        <LoadNote onRetry={preview.retry}>
          <OutageSentence so="this cannot be tried on what happened." />
          {isSavable(rule, outage) && ' The rule can still be saved.'}
        </LoadNote>
      </Section>
    )
  }
  return (
    <Section title="The last 7 days">
      {preview.status === 'loading' ? (
        <PreviewSkeleton />
      ) : (
        <div className="flex flex-col gap-3">
          <PreviewResult
            preview={preview.preview}
            rule={rule}
            isRecounting={preview.isRecounting}
          />
        </div>
      )}
    </Section>
  )
}
