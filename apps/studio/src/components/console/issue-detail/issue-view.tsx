import { Page } from '@/components/shared/page'
import { useTabName } from '../console-topbar'
import { IssueEvent } from './issue-event'
import { IssueHeader } from './issue-header'
import { IssueRail } from './issue-rail'
import { IssueTimeline } from './issue-timeline'
import { IssueUnavailable } from './issue-unavailable'
import { type IssueViewProps, useIssueDetail, useIssueEvent } from './lib'

/** The decision, then the evidence with what surrounds it beside it, or under it in a narrow pane. */
export function IssueView({ issueId, seed, eventChoice, isPage = false }: IssueViewProps) {
  const state = useIssueDetail(issueId, seed)
  const eventState = useIssueEvent(issueId, eventChoice)
  const { issue, detail, status, period } = state
  const isFailed = status === 'failed'
  useTabName(isPage ? issue?.title : null)

  if (!issue || status === 'missing') return <IssueUnavailable state={state} isPage={isPage} />

  return (
    <Page className="@container">
      <IssueHeader issue={issue} event={eventState.event} isPage={isPage} />
      <div className="grid gap-x-12 gap-y-8 px-gutter pb-10 @5xl:grid-cols-[minmax(0,1fr)_280px] @6xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-8">
          <IssueTimeline
            issue={issue}
            detail={detail}
            period={period}
            onPeriod={state.setPeriod}
            isFailed={isFailed}
            onRetry={state.retry}
          />
          <IssueEvent issue={issue} state={eventState} />
        </div>
        <IssueRail issue={issue} detail={detail} isFailed={isFailed} />
      </div>
    </Page>
  )
}
