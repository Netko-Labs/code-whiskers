import { describe, expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import { renderPage } from '@/shared/render-page'
import { CodebaseMapPage, MemoryPage, PullRequestsPage, RepositoriesPage } from './code-review'
import { IssueListPage } from './issues'
import { ProjectList } from './projects'
import { ReleaseList } from './releases'
import { LogsExplorer, SavedQueriesPage, ServicesPage, TracesPage } from './telemetry'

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

const EVERY: [string, ReactNode][] = [
  ...UNFILTERED,
  ...FILTERED.map(([name, page]): [string, ReactNode] => [`${name}, filtered`, page]),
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

  test.each(UNFILTERED)('%s: nothing moves when the scope opens', async (_, page) => {
    const html = await renderPage(page)
    expect(html).toMatch(/<button\b[^>]*data-toolbar="scope"/)
    // An open popover stands a focus guard before its trigger, so places are known by name.
    expect(html.match(/role="toolbar" class="([^"]*)"/)?.[1]).not.toContain('first-child')
  })

  test.each(EVERY)('%s: a button is called what it shows', async (_, page) => {
    const buttons = namedButtons(await renderPage(page))
    expect(
      buttons.filter(({ name, shown }) => !shown.every((word) => name.includes(word))),
    ).toEqual([])
  })
})
