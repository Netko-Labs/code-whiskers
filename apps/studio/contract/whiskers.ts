import type { App } from '@code-whiskers/whiskers-api'
import type { PullRequestListParams } from '../src/integrations/whiskers/lib'
import type * as Console from '../src/integrations/whiskers/lib/schemas'
import type { Answer, Knows, Reads } from './types'

type C = typeof Console
type V1 = App['~Routes']['v1']
type Issue = V1['issues'][':issueId']
type Project = V1['projects'][':projectId']
type Trace = V1['traces'][':traceId']

/** The console's schemas next to the routes `src/integrations/whiskers/queries` reads with them. */
export type ConsoleReads = [
  Reads<C['whiskersOverviewSchema'], Answer<V1['overview']['get']>>,
  Reads<C['whiskersInstanceSchema'], Answer<V1['instance']['get']>>,
  Reads<C['usageSchema'], Answer<V1['usage']['get']>>,
  Reads<C['whiskersHotspotListSchema'], Answer<V1['hotspots']['get']>>,
  Reads<C['whiskersHotspotFindingsSchema'], Answer<V1['hotspots']['findings']['get']>>,
  Reads<C['whiskersReviewListSchema'], Answer<V1['reviews']['get']>>,
  Reads<C['whiskersReviewedRepositoryListSchema'], Answer<V1['repositories']['get']>>,
  Reads<C['whiskersPullRequestListSchema'], Answer<V1['pull-requests']['get']>>,
  Reads<
    C['whiskersPullRequestReviewsSchema'],
    Answer<V1['reviews'][':reviewId']['pull-request']['get']>
  >,
  Reads<
    C['whiskersMergeBriefSchema'],
    Answer<V1['reviews']['pr'][':owner'][':repo'][':number']['brief']['get']>
  >,
  Reads<C['whiskersRerunAnswerSchema'], Answer<V1['reviews']['rerun']['post']>>,
  Reads<C['whiskersIssuePageSchema'], Answer<V1['issues']['get']>>,
  Reads<C['whiskersEnvironmentsSchema'], Answer<V1['issues']['environments']['get']>>,
  Reads<C['whiskersIssueDetailSchema'], Answer<Issue['get']>>,
  Reads<C['whiskersIssueEventListSchema'], Answer<Issue['events']['get']>>,
  Reads<C['whiskersEventDetailSchema'], Answer<Issue['events'][':eventId']['get']>>,
  Reads<C['whiskersSuspectCommitsSchema'], Answer<Issue['suspect-commits']['get']>>,
  Reads<C['whiskersReleaseListSchema'], Extract<Answer<V1['releases']['get']>, unknown[]>>,
  Reads<C['whiskersReleasePageSchema'], Answer<V1['releases']['get']>>,
  Reads<C['whiskersReleaseDetailSchema'], Answer<V1['releases']['detail']['get']>>,
  Reads<C['whiskersIssuePageSchema'], Answer<V1['releases']['issues']['get']>>,
  Reads<C['whiskersDeployPageSchema'], Answer<V1['releases']['deploys']['get']>>,
  Reads<C['whiskersProjectListSchema'], Answer<V1['projects']['get']>>,
  Reads<C['whiskersProjectSchema'], Answer<V1['projects']['post']>>,
  Reads<C['whiskersProjectSchema'], Answer<Project['get']>>,
  Reads<C['whiskersProjectSchema'], Answer<Project['patch']>>,
  Reads<C['whiskersDeletedSchema'], Answer<Project['delete']>>,
  Reads<C['whiskersTestEventSchema'], Answer<Project['test-event']['post']>>,
  Reads<C['whiskersProjectKeySchema'], Answer<Project['keys']['post']>>,
  Reads<C['whiskersProjectKeySchema'], Answer<Project['keys'][':keyId']['patch']>>,
  Reads<C['whiskersDeletedSchema'], Answer<Project['keys'][':keyId']['delete']>>,
  Reads<C['whiskersLatestTelemetrySchema'], Answer<V1['telemetry']['latest']['get']>>,
  Reads<C['whiskersLogListSchema'], Answer<V1['logs']['get']>>,
  Reads<C['whiskersLogVolumeSchema'], Answer<V1['logs']['volume']['get']>>,
  Reads<C['whiskersLogPatternListSchema'], Answer<V1['log-patterns']['get']>>,
  Reads<C['whiskersTraceListSchema'], Answer<V1['traces']['get']>>,
  Reads<C['whiskersTraceStatsSchema'], Answer<V1['traces']['stats']['get']>>,
  Reads<C['whiskersSpanListSchema'], Answer<Trace['get']>>,
  Reads<C['whiskersTraceContextSchema'], Answer<Trace['context']['get']>>,
  Reads<C['whiskersServiceListSchema'], Answer<V1['services']['get']>>,
  Reads<C['whiskersServiceStatsPageSchema'], Answer<V1['services']['stats']['get']>>,
]

/** What the console asks a list for. */
export type ConsoleAsks = [
  Knows<keyof PullRequestListParams | 'status' | 'cursor' | 'limit', V1['pull-requests']['get']>,
]
