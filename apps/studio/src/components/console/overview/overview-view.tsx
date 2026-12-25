import { Page, PageBody } from '@/components/shared/page'
import { DEFAULT_RANGE, type OverviewViewProps } from './lib'
import { OverviewBoard } from './overview-board'

/** The console's front door: what needs a person, then everything that happened on one clock. */
export function OverviewView({ range = DEFAULT_RANGE }: OverviewViewProps) {
  return (
    <Page className="@container">
      <PageBody width="full" className="grow gap-8 max-md:gap-6">
        <OverviewBoard range={range} />
      </PageBody>
    </Page>
  )
}
