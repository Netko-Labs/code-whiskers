import { expect, test } from 'bun:test'
import { pathsWhere } from '@/shared/read-sources'

test('the ring of a settings row stands on the line of its name, as in a list', async () => {
  const found = await pathsWhere(
    'components/console',
    (text) => text.includes('<SettingsRow>') && text.includes('<StateRing'),
    { files: '**/*-row.tsx' },
  )
  expect(found).toEqual([])
})

test('rows open with a line and leave the last one open, under a heading or not', async () => {
  const pages = ['settings', 'projects', 'shared/settings-ui']
  const found = pages.map((page) =>
    pathsWhere(`components/console/${page}`, (text) => text.includes('border-y')),
  )
  expect(await Promise.all(found)).toEqual(pages.map(() => []))
})
