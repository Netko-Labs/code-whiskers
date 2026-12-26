import { OutageSentence } from '../../../shared/outage'
import { SettingsSection, Unanswered } from '../../../shared/settings-ui'
import { USAGE_DAYS, useInstanceUsage } from './lib'
import { ReviewFacts } from './review-facts'
import { UsageChart } from './usage-chart'
import { UsageSkeleton } from './usage-skeleton'

export function InstanceUsage() {
  const { days, lanes, worker, isLoading, isError, retry } = useInstanceUsage()

  return (
    <SettingsSection
      id="usage"
      title="Usage"
      description={`What arrived in the last ${USAGE_DAYS} days, by UTC day. Each row has its own scale.`}
    >
      {isError ? (
        <Unanswered
          title="The counts did not load"
          description={<OutageSentence so="what arrived is unknown, not zero." />}
          onRetry={retry}
        />
      ) : isLoading ? (
        <UsageSkeleton />
      ) : (
        <div className="flex flex-col gap-4">
          <UsageChart days={days} lanes={lanes} />
          {worker && <ReviewFacts worker={worker} />}
        </div>
      )}
    </SettingsSection>
  )
}
