import { expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { ResponseError } from '@/integrations/observability'
import { whiskersPullRequestReviewsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { RulesPage } from './alerts'
import {
  CodebaseMapPage,
  MemoryPage,
  PullRequestsPage,
  RepositoriesPage,
  ReviewPage,
} from './code-review'
import { IntegrationsPage } from './integrations'
import { IssueListPage } from './issues'
import { ProjectList } from './projects'
import { ReleaseList } from './releases'
import { LogsExplorer, SavedQueriesPage, ServicesPage, TracesPage } from './telemetry'
import { TriageView } from './triage'

const LISTED: [string, ReactNode][] = [
  ['the inbox', <TriageView key="inbox" bucket="inbox" filter="all" selectedId={undefined} />],
  ['issues', <IssueListPage key="issues" kind="issues" search={{}} />],
  ['regressions', <IssueListPage key="regressions" kind="regressions" search={{}} />],
  ['alerts', <RulesPage key="alerts" />],
  ['releases', <ReleaseList key="releases" search={{}} />],
  ['live logs', <LogsExplorer key="logs" search={{}} />],
  ['traces', <TracesPage key="traces" search={{}} />],
  ['services', <ServicesPage key="services" search={{}} />],
  ['saved queries', <SavedQueriesPage key="saved" />],
  ['pull requests', <PullRequestsPage key="prs" search={{}} />],
  ['repositories', <RepositoriesPage key="repositories" search={{}} />],
  ['the codebase map', <CodebaseMapPage key="map" search={{}} />],
  ['memory', <MemoryPage key="memory" search={{}} />],
  ['projects', <ProjectList key="projects" />],
  ['integrations', <IntegrationsPage key="integrations" />],
]

test.each(LISTED)('%s leaves the h1 to the top bar', async (_, page) => {
  expect(await renderPage(page)).not.toContain('<h1')
})

test.each([
  ['is gone', new ResponseError('Not found', 404)],
  ['did not load', new Error('no answer')],
])('a review that %s still titles its page', async (_, error) => {
  const { queryKey } = whiskersPullRequestReviewsQuery('r1')
  const seed = (queryClient: QueryClient) => failRead(queryClient, queryKey, error)
  expect((await renderPage(<ReviewPage reviewId="r1" />, { seed })).match(/<h1/g)).toHaveLength(1)
})
