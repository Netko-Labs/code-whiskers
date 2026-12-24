import { Page, PageBody } from '@/components/shared/page'
import type { OverviewViewProps } from './lib'
import { OverviewBoard } from './overview-board'

/** The console's front door: what needs a human, then everything that happened on one clock. */
export function OverviewView({ range }: OverviewViewProps) {
  return (
    <Page className="@container">
      <PageBody width="full" className="gap-8 max-md:gap-6">
        <OverviewBoard range={range} />
      </PageBody>
    </Page>
  )
}
