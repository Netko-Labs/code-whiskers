import { describe, expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import { renderPage } from '@/shared/render-page'
import { RuleEditorPage } from './alerts'
import { CodebaseMapPage, MemoryPage, RepositoriesPage, ReviewPage } from './code-review'
import { IssuePage } from './issue-detail'
import { IssueListPage } from './issues'
import { OverviewView } from './overview'
import { ProjectList, ProjectPage } from './projects'
import { ReleaseList, ReleasePage } from './releases'
import { ServicesPage, TraceDetailPage, TracesPage } from './telemetry'

/** A list that reads as a table, and one of its column labels. */
const TABLES: [string, ReactNode, string][] = [
  ['issues', <IssueListPage key="issues" kind="issues" search={{}} />, 'First seen'],
  ['releases', <ReleaseList key="releases" search={{}} />, 'Where it runs'],
  ['projects', <ProjectList key="projects" />, 'Last trace'],
  ['memory', <MemoryPage key="memory" search={{}} />, 'Read in'],
  ['repositories', <RepositoriesPage key="repositories" search={{}} />, 'Who merges'],
  ['the codebase map', <CodebaseMapPage key="map" search={{}} />, 'Directory'],
  ['traces', <TracesPage key="traces" search={{}} />, 'Started'],
  ['services', <ServicesPage key="services" search={{}} />, 'Last heard'],
]

/** A page that is headed by what it shows, which it does not know yet. */
const HEADED_BY_DATA: [string, ReactNode][] = [
  ['the overview', <OverviewView key="overview" range="7d" />],
  ['one issue', <IssuePage key="issue" issueId="1" eventId={null} onEvent={() => {}} />],
  ['one rule', <RuleEditorPage key="rule" ruleId="r1" />],
  ['one release', <ReleasePage key="release" version="1.0" projectId="7" />],
  ['one project', <ProjectPage key="project" projectId="7" />],
  ['one trace', <TraceDetailPage key="trace" traceId="c0ffee" spanId={undefined} />],
  ['one pull request', <ReviewPage key="review" reviewId="r1" />],
]

const PLACEHOLDER = 'data-slot="skeleton"'

describe('before the first answer', () => {
  test.each(TABLES)(
    '%s: the columns are named, so the rows come in under them',
    async (_, page, label) => {
      const html = await renderPage(page)
      expect(html).toContain(PLACEHOLDER)
      expect(html).toContain(`>${label}</`)
    },
  )

  test.each(HEADED_BY_DATA)('%s: the page has a heading', async (_, page) => {
    const html = await renderPage(page)
    expect(html).toContain(PLACEHOLDER)
    expect(html.match(/<h1/g)).toHaveLength(1)
  })
})
