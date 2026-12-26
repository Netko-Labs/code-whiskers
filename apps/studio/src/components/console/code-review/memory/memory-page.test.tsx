import { describe, expect, test } from 'bun:test'
import type { Organization } from '@/integrations/studio-api'
import {
  memoryActivityQuery,
  memoryQuery,
  organizationsQuery,
  repositoriesQuery,
} from '@/integrations/studio-api'
import { type WhiskersProject, whiskersProjectsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import type { MemorySearch } from './lib'
import { entryWith, noteWith, repositoryWith } from './lib/utils/fixtures'
import { MemoryPage } from './memory-page'

const PROJECTS = [
  { id: '7', name: 'checkout-api', repository: 'acme/checkout', keys: [] },
  { id: '8', name: 'mail-gateway', repository: null, keys: [] },
] as unknown as WhiskersProject[]

const DELETED = { kind: 'rule', body: 'Money is integer cents', status: 'active' } as const
const NOTES = [noteWith({ body: 'Money is integer cents', repository: 'acme/checkout' })]
const ITS_END = [
  entryWith({ action: 'deleted', before: DELETED, after: null }),
  entryWith({ id: 'e0', after: DELETED }),
]

const render = (scope: string, search: MemorySearch = {}, isKnown = true, notes = NOTES) =>
  renderPage(<MemoryPage search={search} />, {
    search: `?scope=${scope}`,
    seed: (queryClient) => {
      queryClient.setQueryData(memoryQuery().queryKey, notes)
      queryClient.setQueryData(memoryActivityQuery().queryKey, notes.length > 0 ? [] : ITS_END)
      queryClient.setQueryData(organizationsQuery().queryKey, [
        { installationId: 7, login: 'acme' } as Organization,
      ])
      queryClient.setQueryData(repositoriesQuery().queryKey, [repositoryWith(1, 'checkout')])
      if (isKnown) queryClient.setQueryData(whiskersProjectsQuery().queryKey, PROJECTS)
      else failRead(queryClient, whiskersProjectsQuery().queryKey)
    },
  })

test('a search looks through all notes, also those far down that are not drawn yet', async () => {
  const many = Array.from({ length: 300 }, (_, at) =>
    noteWith({ id: `n${at}`, body: `Note number ${at}`, uses: 300 - at }),
  )
  const last = 'Note number 299'
  const words = proseOf(await render('', {}, true, many))
  expect(words).toContain('Context 300')
  expect(words).toContain('250 of 300 notes')
  expect(words).not.toContain(last)
  expect(await render('', { q: 'number 299' }, true, many)).toContain(last)
})

test('a path that does not fit breaks after a folder, not in the middle of its name', async () => {
  const notes = [noteWith({ paths: ['packages/checkout/payment-methods/**'] })]
  const [, path = ''] = (await render('', {}, true, notes)).match(/<code[^>]*>(.*?)<\/code>/) ?? []
  const folders = ['packages/', 'checkout/', 'payment-methods/', '**']
  expect(path.split(/<[^>]+>/).filter(Boolean)).toEqual(folders)
})

test('a group is read as its kind, how many and what they do', async () => {
  const html = await render('acme/checkout')
  expect(html.replace(/<[^>]*>/g, '')).toContain('Context 1 How the code works')
})

describe("notes in a project's scope", () => {
  test('are those of the repository it is linked to', async () => {
    expect(await render('project:7')).toContain('Money is integer cents')
  })

  test('are not called none while it is unknown which repository that is', async () => {
    const html = await render('project:7', {}, false)
    expect(html).toContain('Memory did not load')
    expect(html).not.toContain('No notes in use')
  })

  test('a repository needs no project list', async () => {
    expect(await render('acme/checkout', {}, false)).toContain('Money is integer cents')
  })

  test('are listed and counted without those of another repository', async () => {
    const elsewhere = noteWith({ id: 'n2', body: 'Pages are public', repository: 'acme/site' })
    const words = proseOf(await render('acme/checkout', {}, true, [...NOTES, elsewhere]))
    expect(words).toContain('Money is integer cents')
    expect(words).not.toContain('Pages are public')
    expect(words).toMatch(/In use 1 Retired 0/)
  })

  test('a project without a repository says that is why, and how to link one', async () => {
    const html = await render('project:8')
    expect(html).toContain('No notes for mail-gateway')
    expect(html).toContain('Link a repository')
    expect(html).toContain('Show all repositories')
  })

  test('notes of an organization that is not yours are not called none', async () => {
    for (const tab of [undefined, 'retired', 'activity'] as const) {
      const html = await render('other/toolkit', { tab })
      expect(html).toContain('No notes to show for other/toolkit')
      expect(html).toContain('other is not one of yours here')
      expect(html).not.toContain('Add a note')
      expect(proseOf(html)).toMatch(/In use Retired Activity/)
    }
    expect(proseOf(await render('acme/checkout'))).toMatch(/In use 1 Retired 0 Activity/)
  })

  test('a tab without notes fills the page, as every list without anything does', async () => {
    const elsewhere = [noteWith({ repository: 'acme/site' })]
    for (const scope of ['acme/checkout', 'other/toolkit', 'project:8']) {
      for (const tab of [undefined, 'retired', 'activity'] as const) {
        expect(await render(scope, { tab }, true, elsewhere)).toContain('min-h-[320px] flex-1')
      }
    }
  })

  test('a place that is not here is called that, and not one without notes', async () => {
    for (const [scope, place] of [
      ['acme/renamed', 'acme/renamed'],
      ['project:99', 'Project 99'],
    ] as const) {
      for (const tab of [undefined, 'retired', 'activity'] as const) {
        const html = await render(scope, { tab })
        expect(html).toContain(`${place} not found`)
        expect(html).toContain('Show all repositories')
        expect(html).not.toMatch(/No notes|Nothing retired|No changes|Link a repository/)
      }
    }
  })

  test('a quiet activity names where the console is looking', async () => {
    expect(await render('acme/checkout', { tab: 'activity' })).toContain(
      'No changes for acme/checkout yet',
    )
  })
})

test('a tab with no notes has its tabs and nothing to filter them by', async () => {
  const [some, none] = [await render(''), await render('', {}, true, [])]
  for (const control of ['>Kind<', 'placeholder="Text, path, person…"']) {
    expect(some).toContain(control)
    expect(none).not.toContain(control)
  }
})

test('a search that finds its note under the other tab says so and leads there', async () => {
  const notes = [...NOTES, noteWith({ id: 'n2', body: 'Pages are public', status: 'retired' })]
  const inUse = await render('', { q: 'pages are' }, true, notes)
  expect(proseOf(inUse)).toContain('Nothing here, but 1 note under Retired matches.')
  expect(inUse).toContain('Look in Retired')
  expect(proseOf(inUse)).toMatch(/In use 0 Retired 1/)
  const retired = await render('', { tab: 'retired', q: 'integer' }, true, notes)
  expect(proseOf(retired)).toContain('Nothing here, but 1 note under In use matches.')
  const nowhere = await render('', { q: 'semicolons' }, true, notes)
  expect(nowhere).toContain('No note matches “semicolons”.')
  expect(nowhere).not.toContain('Look in')
})

test('the notes in use say where a review names the ones it had no room for', async () => {
  const foot = 'Its page names what did not fit.'
  expect(proseOf(await render(''))).toContain(foot)
  const retired = [noteWith({ status: 'retired' })]
  expect(proseOf(await render('', { tab: 'retired' }, true, retired))).not.toContain(foot)
})

test('after the last note is deleted, Activity still leads to the way to take it back', async () => {
  expect(await render('', {}, true, [])).toMatch(/<nav aria-label="Which notes".*Activity.*<\/nav>/)
  const activity = await render('', { tab: 'activity' }, true, [])
  expect(activity).toContain('Money is integer cents')
  expect(proseOf(activity)).toMatch(/deleted a rule .* Undo .*added a rule/)
  expect(activity.match(/>Undo</g)).toHaveLength(1)
})

test('a button repeated down a list is described by its own note or change', async () => {
  const notes = ['a', 'b'].map((id) => noteWith({ id, body: `Note ${id}`, status: 'retired' }))
  const retired = await render('', { tab: 'retired' }, true, notes)
  for (const { id, body } of notes) {
    expect(retired).toMatch(new RegExp(`id="note-${id}"[^>]*>(<[^>]*>)*${body}<`))
    expect(retired.split(`aria-describedby="note-${id}"`)).toHaveLength(3)
  }
  const activity = await render('', { tab: 'activity' }, true, [])
  expect(activity).toMatch(/id="change-e1".*Money is integer cents.*aria-describedby="change-e1"/s)
})

test('a note stored with the same path twice shows it once', async () => {
  const notes = [noteWith({ paths: ['src/**', 'src/**'] })]
  const html = await render('', {}, true, notes)
  expect(html.replaceAll(/<[^>]+>/g, '').match(/src\/\*\*/g)).toHaveLength(1)
})
