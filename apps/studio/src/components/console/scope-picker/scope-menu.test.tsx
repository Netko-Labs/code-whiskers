import { describe, expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import type { ScopeChoice, ScopeChoices } from './lib'
import { ScopeMenu } from './scope-menu'

const ALL: ScopeChoice = { value: null, kind: 'all', label: 'All repos', count: 5 }
const CHECKOUT: ScopeChoice = {
  value: 'acme/checkout',
  kind: 'repository',
  label: 'checkout',
  count: 5,
}
const CRON: ScopeChoice = { value: 'project:9', kind: 'project', label: 'nightly-cron', count: 0 }

function menu(patch: Partial<ScopeChoices> = {}) {
  const choices: ScopeChoices = {
    repositories: [CHECKOUT],
    projects: [],
    all: ALL,
    current: ALL,
    state: 'ready',
    pick: () => {},
    retry: () => {},
    ...patch,
  }
  return renderPage(<ScopeMenu choices={choices} onClose={() => {}} />)
}

describe('ScopeMenu', () => {
  test('says how much waits where, and which one is on', async () => {
    const html = await menu({ current: CHECKOUT })
    expect(html).toContain('5<span class="sr-only"> need you</span>')
    expect(html.match(/aria-current="true"/g)).toHaveLength(1)
    expect(html).toMatch(/aria-current="true"[^>]*><span title="acme\/checkout"/)
  })

  test('a repository and its owner are read as two words', async () => {
    const html = await menu({ repositories: [{ ...CHECKOUT, owner: 'acme' }] })
    expect(html.replace(/<[^>]*>/g, '')).toContain('checkout acme')
  })

  test('a list that did not load says so and can be asked for again', async () => {
    const failed = await menu({ repositories: [], state: 'failed' })
    expect(failed).toContain('Some repositories did not load.')
    expect(failed).toContain('Try again')
    expect(failed).not.toContain('Connect a repository')
    expect(await menu({ state: 'loading' })).toContain('Loading repositories…')
  })

  test('what is missing leads to where it is added', async () => {
    expect(await menu({ repositories: [] })).toContain('href="/console/repositories"')
    expect(await menu({ projects: [CRON] })).toContain('href="/console/projects"')
    expect(await menu()).not.toContain('href=')
  })
})
