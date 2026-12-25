import { describe, expect, test } from 'bun:test'
import { crumbsFor, parentOf, titleFor } from './utils'

const names = (id: string) => (id === 'p1' ? 'web' : undefined)

describe('crumbsFor', () => {
  test('a listed page sits under its group in the sidebar', () => {
    expect(crumbsFor('/console/pull-requests', names)).toEqual([
      { label: 'Code review' },
      { label: 'Pull requests', isHeading: true },
    ])
    expect(crumbsFor('/console/integrations', names)).toEqual([
      { label: 'Organization' },
      { label: 'Integrations', isHeading: true },
    ])
  })

  test('the overview is one crumb', () => {
    expect(crumbsFor('/console/overview', names)).toEqual([{ label: 'Overview' }])
  })

  test('alerts pages, and a rule by its name, which is never its id', () => {
    expect(crumbsFor('/console/alerts', names).map((c) => c.label)).toEqual(['Errors', 'Alerts'])
    expect(crumbsFor('/console/alerts/destinations', names)).toEqual([
      { label: 'Errors' },
      { label: 'Alerts', to: '/console/alerts' },
      { label: 'Destinations', isHeading: true },
    ])
    expect(crumbsFor('/console/alerts/0b6f7c1e', names).at(-1)?.label).toBe('Rule')
    expect(crumbsFor('/console/alerts/constructor', names).at(-1)?.label).toBe('Rule')
    expect(crumbsFor('/console/alerts/r1', () => 'Production').at(-1)?.label).toBe('Production')
    expect(crumbsFor('/console/alerts/new', () => 'Production').at(-1)?.label).toBe('New rule')
  })

  test('triage buckets', () => {
    expect(crumbsFor('/console/triage/assigned', names).at(-1)?.label).toBe('Assigned to me')
  })

  test('issues link back to the list and show a short id', () => {
    const crumbs = crumbsFor('/console/issues/0123456789abcdef', names)
    expect(crumbs[1]).toEqual({ label: 'Issues', to: '/console/issues' })
    expect(crumbs[2]).toEqual({ label: '01234567', isMono: true })
  })

  test('a review links back to pull requests, and is one by its number, never by its id', () => {
    const crumbs = crumbsFor('/console/reviews/0123456789abcdef', names)
    expect(crumbs[1]).toEqual({ label: 'Pull requests', to: '/console/pull-requests' })
    expect(crumbs[2]).toEqual({ label: 'Pull request' })
    expect(crumbsFor('/console/reviews/r1', () => '#426')[2]).toEqual({
      label: '#426',
      isMono: true,
    })
  })

  test('a release reads as its version, decoded and short when it is a sha', () => {
    expect(crumbsFor('/console/releases/web%401.4.0', names).at(-1)).toEqual({
      label: 'web@1.4.0',
      isMono: true,
    })
    expect(crumbsFor(`/console/releases/${'a'.repeat(40)}`, names).at(-1)?.label).toBe('aaaaaaa')
    expect(crumbsFor('/console/releases/%E0%A4%A', names).at(-1)?.label).toBe('%E0%A4%A')
  })

  test('a trace links back to traces and shows a short id', () => {
    const crumbs = crumbsFor('/console/traces/4bf92f3577b34da6a3ce929d0e0e4736', names)
    expect(crumbs).toEqual([
      { label: 'Telemetry' },
      { label: 'Traces', to: '/console/traces' },
      { label: '4bf92f35', isMono: true },
    ])
  })

  test('projects use the name when known, and never a bare number', () => {
    expect(crumbsFor('/console/projects/p1', names).at(-1)).toEqual({ label: 'web' })
    expect(crumbsFor('/console/projects/7', names).at(-1)).toEqual({ label: 'Project 7' })
    expect(crumbsFor('/console/projects/new', names).at(-1)?.label).toBe('New project')
  })

  test("a project's setup leads back to the project", () => {
    const crumbs = crumbsFor('/console/projects/p1/setup', names)
    expect(crumbs.map(({ label }) => label)).toEqual(['Projects', 'web', 'Setup'])
    expect(parentOf(crumbs)?.to).toBe('/console/projects/p1')
  })

  test('the projects index stands alone; its children link back to it', () => {
    expect(crumbsFor('/console/projects', names)).toEqual([{ label: 'Projects', isHeading: true }])
    expect(crumbsFor('/console/projects/p1', names)[0]).toEqual({
      label: 'Projects',
      to: '/console/projects',
    })
  })

  test('settings tabs sit under Settings', () => {
    expect(crumbsFor('/console/settings/api-keys', names)).toEqual([
      { label: 'Settings', to: '/console/settings/general' },
      { label: 'API keys', isHeading: true },
    ])
  })

  test('a page with its own header keeps its crumb a plain label', () => {
    for (const path of ['/console/overview', '/console/issues/0123456789', '/console/alerts/new']) {
      expect(crumbsFor(path, names).at(-1)?.isHeading).toBeUndefined()
    }
  })

  test('back goes to the nearest page that links', () => {
    expect(parentOf(crumbsFor('/console/issues/0123456789', names))?.to).toBe('/console/issues')
    expect(parentOf(crumbsFor('/console/alerts/new', names))?.to).toBe('/console/alerts')
    expect(parentOf(crumbsFor('/console/issues', names))).toBeUndefined()
  })

  test('unknown paths have no trail', () => {
    expect(crumbsFor('/console', names)).toEqual([])
    expect(crumbsFor('/console/nope', names)).toEqual([])
  })
})

describe('titleFor', () => {
  test('two open tabs never share a name', () => {
    const paths = [
      '/console/triage/inbox',
      '/console/issues',
      '/console/issues/0123456789abcdef',
      '/console/reviews/0123456789abcdef',
      '/console/settings/api-keys',
      '/console/releases/web%401.4.0',
      '/console/alerts',
      '/console/alerts/new',
      '/console/alerts/activity',
      '/console/integrations',
      '/console/projects/7',
      '/console/projects/7/setup',
      '/console/saved-queries',
    ]
    expect(paths.map((path) => titleFor(path))).toEqual([
      'Inbox · CodeWhiskers',
      'Issues · CodeWhiskers',
      '01234567 · Issues · CodeWhiskers',
      'Pull request · Pull requests · CodeWhiskers',
      'API keys · Settings · CodeWhiskers',
      'web@1.4.0 · Releases · CodeWhiskers',
      'Alerts · CodeWhiskers',
      'New rule · Alerts · CodeWhiskers',
      'Activity · Alerts · CodeWhiskers',
      'Integrations · CodeWhiskers',
      'Project 7 · Projects · CodeWhiskers',
      'Setup · Project 7 · CodeWhiskers',
      'Saved queries · CodeWhiskers',
    ])
  })

  test('a page that knows what it shows is called that, still with its place', () => {
    expect(titleFor('/console/issues/0123456789abcdef', 'TypeError: price')).toBe(
      'TypeError: price · Issues · CodeWhiskers',
    )
    expect(titleFor('/console/alerts/0123456789abcdef', 'Stripe failures')).toBe(
      'Stripe failures · Alerts · CodeWhiskers',
    )
    expect(titleFor('/console/issues/0123456789abcdef', null)).toBe(
      '01234567 · Issues · CodeWhiskers',
    )
  })

  test('a project names its own tab, and the place its setup belongs to', () => {
    expect(titleFor('/console/projects/7', 'web')).toBe('web · Projects · CodeWhiskers')
    expect(titleFor('/console/projects/7/setup', 'web')).toBe('Setup · web · CodeWhiskers')
  })

  test('a path nobody knows is still the console', () => {
    expect(titleFor('/console')).toBe('Console · CodeWhiskers')
  })
})
