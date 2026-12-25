import { expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import { failReads } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { ActivityPage, DestinationsPage, RuleEditorPage, RulesPage } from './alerts'
import {
  CodebaseMapPage,
  MemoryPage,
  PullRequestsPage,
  RepositoriesPage,
  ReviewPage,
} from './code-review'
import { IntegrationsPage } from './integrations'
import { IssuePage } from './issue-detail'
import { IssueListPage } from './issues'
import { ProjectList, ProjectPage } from './projects'
import { ReleaseList, ReleasePage } from './releases'
import {
  LogsExplorer,
  SavedQueriesPage,
  ServicesPage,
  TraceDetailPage,
  TracesPage,
} from './telemetry'

/** The page, and what it says is missing. */
const PAGES: [string, ReactNode, string][] = [
  ['issues', <IssueListPage key="issues" kind="issues" search={{}} />, 'Issues'],
  ['regressions', <IssueListPage key="back" kind="regressions" search={{}} />, 'Regressions'],
  [
    'one issue',
    <IssuePage key="issue" issueId="1" eventId={null} onEvent={() => {}} />,
    'The issue',
  ],
  ['alert rules', <RulesPage key="rules" />, 'Rules'],
  ['one rule', <RuleEditorPage key="rule" ruleId="r1" />, 'The rule'],
  ['a new rule', <RuleEditorPage key="new" />, 'Your organizations'],
  ['alert activity', <ActivityPage key="activity" search={{}} />, 'Activity'],
  ['destinations', <DestinationsPage key="destinations" />, 'Destinations'],
  ['integrations', <IntegrationsPage key="integrations" />, '5 of 5 connections'],
  ['releases', <ReleaseList key="releases" search={{}} />, 'Releases'],
  ['one release', <ReleasePage key="release" version="1.0" projectId="7" />, 'The release'],
  ['projects', <ProjectList key="projects" />, 'Projects'],
  ['one project', <ProjectPage key="project" projectId="7" />, 'The project'],
  ['pull requests', <PullRequestsPage key="prs" search={{}} />, 'Pull requests'],
  ['one pull request', <ReviewPage key="review" reviewId="r1" />, 'The pull request'],
  ['repositories', <RepositoriesPage key="repositories" search={{}} />, 'Repositories'],
  ['the codebase map', <CodebaseMapPage key="map" search={{}} />, 'The codebase map'],
  ['memory', <MemoryPage key="memory" search={{}} />, 'Memory'],
  ['saved queries', <SavedQueriesPage key="views" />, 'Saved queries'],
  ['live logs', <LogsExplorer key="logs" search={{}} />, 'Log lines'],
  ['log patterns', <LogsExplorer key="patterns" search={{ view: 'patterns' }} />, 'Patterns'],
  ['traces', <TracesPage key="traces" search={{}} />, 'Traces'],
  ['one trace', <TraceDetailPage key="trace" traceId="c0ffee" spanId={undefined} />, 'The trace'],
  ['services', <ServicesPage key="services" search={{}} />, 'Services'],
]

/** One thing, or a table of every source: nothing on them narrows a list. */
const WITHOUT_TOOLBAR = [
  'one issue',
  'one rule',
  'a new rule',
  'integrations',
  'one release',
  'one project',
  'one pull request',
  'one trace',
]

test.each(PAGES)(
  '%s, nothing answers: named once, with one way to ask again',
  async (_, page, what) => {
    const html = await renderPage(page, { seed: failReads })
    expect(html).toContain(`${what} did not load`)
    expect(html.match(/Try again/g)).toHaveLength(1)
    expect(html).not.toContain('OTEL_EXPORTER_OTLP_ENDPOINT')
    expect(html).not.toMatch(/>0</)
  },
)

test.each(PAGES.filter(([name]) => !WITHOUT_TOOLBAR.includes(name)))(
  '%s, nothing answers: its toolbar stays where it was',
  async (_, page) => {
    expect(await renderPage(page, { seed: failReads })).toContain('role="toolbar"')
  },
)
