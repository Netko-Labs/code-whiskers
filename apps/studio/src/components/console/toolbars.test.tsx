import { describe, expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import { renderPage } from '@/shared/render-page'
import { RulesPage } from './alerts'
import { CodebaseMapPage, MemoryPage, PullRequestsPage, RepositoriesPage } from './code-review'
import { IssueListPage } from './issues'
import { ProjectList } from './projects'
import { ReleaseList } from './releases'
import { pullRow, seedConsole } from './shared/console-fixtures'
import { LogsExplorer, SavedQueriesPage, ServicesPage, TracesPage } from './telemetry'
import { TriageView } from './triage'

const NARROWED = { service: 'cart', environment: 'staging' }

const FILTERED: [string, ReactNode, string[]][] = [
  [
    'issues',
    <IssueListPage
      key="issues"
      kind="issues"
      search={{ environment: 'staging', release: '4.2' }}
    />,
    ['staging', '4.2'],
  ],
  [
    'issues of a release named by its commit',
    <IssueListPage key="commit" kind="issues" search={{ release: 'f09d2be1147a' }} />,
    ['f09d2be'],
  ],
  ['releases', <ReleaseList key="releases" search={{ environment: 'staging' }} />, ['staging']],
  ['live logs', <LogsExplorer key="logs" search={NARROWED} />, ['cart', 'staging']],
  [
    'traces',
    <TracesPage key="traces" search={{ ...NARROWED, minMs: 1000 }} />,
    ['cart', 'staging', 'Over 1s'],
  ],
  ['services', <ServicesPage key="services" search={{ environment: 'staging' }} />, ['staging']],
  ['memory', <MemoryPage key="memory" search={{ kind: 'lesson' }} />, ['Lessons']],
  ['pull requests', <PullRequestsPage key="prs" search={{ mine: '1' }} />, ['Mine']],
  [
    'the codebase map',
    <CodebaseMapPage key="map" search={{ blocking: '1' }} />,
    ['Critical and high'],
  ],
]

const UNFILTERED: [string, ReactNode][] = [
  ['issues', <IssueListPage key="issues" kind="issues" search={{}} />],
  ['releases', <ReleaseList key="releases" search={{}} />],
  ['live logs', <LogsExplorer key="logs" search={{}} />],
  ['traces', <TracesPage key="traces" search={{}} />],
  ['services', <ServicesPage key="services" search={{}} />],
  ['memory', <MemoryPage key="memory" search={{}} />],
  ['pull requests', <PullRequestsPage key="prs" search={{}} />],
  ['the codebase map', <CodebaseMapPage key="map" search={{}} />],
]

const SEARCHED: [string, ReactNode][] = [
  ['issues', <IssueListPage key="issues" kind="issues" search={{ q: 'tax' }} />],
  ['releases', <ReleaseList key="releases" search={{ q: 'tax' }} />],
  ['live logs', <LogsExplorer key="logs" search={{ q: 'tax' }} />],
  ['traces', <TracesPage key="traces" search={{ q: 'tax' }} />],
  ['memory', <MemoryPage key="memory" search={{ q: 'tax' }} />],
  ['services', <ServicesPage key="services" search={{}} />],
  ['saved queries', <SavedQueriesPage key="saved" />],
  ['projects', <ProjectList key="projects" />],
  ['pull requests', <PullRequestsPage key="prs" search={{ q: 'tax' }} />],
  ['repositories', <RepositoriesPage key="repositories" search={{ q: 'tax' }} />],
  ['the codebase map', <CodebaseMapPage key="map" search={{ q: 'tax' }} />],
]

/** Filters, "Clear" and the range share a line. */
const RANGED = SEARCHED.filter(([name]) => ['live logs', 'traces', 'services'].includes(name))

const EVERY: [string, ReactNode][] = [
  ...UNFILTERED,
  ...FILTERED.map(([name, page]): [string, ReactNode] => [`${name}, filtered`, page]),
]

const ONLY_FILTER: [string, ReactNode, string][] = [
  ['the inbox', <TriageView key="inbox" bucket="inbox" search={{}} />, 'Show done'],
  ['pull requests', <PullRequestsPage key="prs" search={{ mine: '1' }} />, 'Mine'],
]

const ONLY_MENU: [string, ReactNode, string][] = [
  ['releases', <ReleaseList key="releases" search={{ environment: 'staging' }} />, 'staging'],
  ['memory', <MemoryPage key="memory" search={{ kind: 'lesson' }} />, 'Lessons'],
]

const CLEAR = 'aria-label="Clear filters"'

/** Buttons that carry a name of their own: that name, and each word they show. */
function namedButtons(html: string) {
  return [...html.matchAll(/<button\b[^>]*?aria-label="([^"]*)"[^>]*>(.*?)<\/button>/gs)].map(
    ([, name = '', inner = '']) => ({ name, shown: inner.split(/<[^>]+>/).filter(Boolean) }),
  )
}

describe('the toolbar of a list', () => {
  test.each(FILTERED)(
    '%s: a menu names what is chosen, and nothing repeats it',
    async (_, page, chosen) => {
      const html = await renderPage(page)
      for (const value of chosen) expect(html.split(`>${value}<`)).toHaveLength(2)
      expect(html.split(CLEAR)).toHaveLength(2)
    },
  )

  test('a filter typed but not applied yet shows the key that applies it', async () => {
    const field = (q: string) => renderPage(<LogsExplorer search={{ q }} />)
    expect(await field('declined status:500')).toContain('↵')
    expect(await field('declined')).not.toContain('↵')
  })

  test.each(SEARCHED)('%s: a reload and Back find the words again', async (_, page) => {
    expect(await renderPage(page, { search: '?q=tax' })).toContain('value="tax"')
  })

  test.each(UNFILTERED)('%s: no way to clear what is not set', async (_, page) => {
    expect(await renderPage(page)).not.toContain(CLEAR)
  })

  test('beside a search the scope is narrow on a phone, and else it has the whole line', async () => {
    const issues = await renderPage(<IssueListPage kind="issues" search={{}} />)
    const alerts = await renderPage(<RulesPage />)
    for (const html of [issues, alerts]) {
      expect(html).toContain('data-toolbar="scope"')
      expect(html).toContain('has-data-[toolbar=search]:*:data-[toolbar=scope]:grow-0')
    }
    expect(issues).toContain('data-toolbar="search"')
    expect(alerts).not.toContain('data-toolbar="search"')
  })

  test.each(UNFILTERED)('%s: nothing moves when the scope opens', async (_, page) => {
    const html = await renderPage(page)
    expect(html).toMatch(/<button\b[^>]*data-toolbar="scope"/)
    // An open popover stands a focus guard before its trigger, so places are known by name.
    expect(html.match(/role="toolbar" class="([^"]*)"/)?.[1]).not.toContain('first-child')
  })

  test.each(ONLY_FILTER)(
    '%s: its one filter has no line to itself on a phone',
    async (_, page, name) => {
      const html = await renderPage(page, {
        seed: (queryClient) => seedConsole(queryClient, { pulls: [pullRow()] }),
      })
      const [only = ''] = html.match(/<button\b[^>]*data-toolbar="only"[^>]*>/) ?? []
      expect(only).toContain(`aria-label="${name}"`)
      expect(html).toContain(`>${name}</span>`)
      const several = await renderPage(<IssueListPage kind="issues" search={{ mine: '1' }} />)
      expect(several).toContain('>Mine</span>')
      expect(several).not.toContain('data-toolbar="only"')
    },
  )

  test.each(ONLY_MENU)(
    '%s: its one menu ends the line of the tabs on a phone, and still names what is chosen',
    async (_, page, chosen) => {
      const html = await renderPage(page)
      expect(html).toMatch(
        new RegExp(
          `<button\\b[^>]*data-toolbar="menu"[^>]*>.*?<span class="truncate">${chosen}<`,
          's',
        ),
      )
      expect(html).toContain('data-toolbar="tabs"')
      expect(html).toContain('has-data-[toolbar=menu]:*:data-[toolbar=tabs]:basis-0')
      const several = await renderPage(<IssueListPage kind="issues" search={{ mine: '1' }} />)
      expect(several).not.toContain('data-toolbar="menu"')
    },
  )

  test.each(RANGED)('%s: on a phone "Clear" pushes nothing away when it comes', async (_, page) => {
    const html = await renderPage(page, { search: '?q=tax' })
    expect(html).toMatch(/data-toolbar="clear".*?>Range: </s)
    expect(html).toContain('*:data-[toolbar=clear]:order-1 ')
  })

  test('the range of Services has the sort beside it on a phone, in words', async () => {
    const services = await renderPage(<ServicesPage search={{}} />)
    expect(services).toContain('>Most failures</span>')
    expect(services).not.toMatch(/toolbar:hidden[^>]*>Most failures</)
    expect(services).not.toContain('data-toolbar="sort"')
    const traces = await renderPage(<TracesPage search={{}} />)
    expect(traces).toMatch(/data-toolbar="sort".*?toolbar:hidden">Newest first</s)
  })

  test.each(EVERY)('%s: a button is called what it shows', async (_, page) => {
    const buttons = namedButtons(await renderPage(page))
    expect(
      buttons.filter(({ name, shown }) => !shown.every((word) => name.includes(word))),
    ).toEqual([])
  })
})
