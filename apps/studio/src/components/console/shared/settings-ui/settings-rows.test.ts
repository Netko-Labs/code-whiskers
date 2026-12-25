import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const CONSOLE = `${import.meta.dir}/../..`

test('the ring of a settings row stands on the line of its name, as in a list', async () => {
  const found: string[] = []
  for await (const path of new Glob('**/*-row.tsx').scan(CONSOLE)) {
    const text = await Bun.file(`${CONSOLE}/${path}`).text()
    if (text.includes('<SettingsRow>') && text.includes('<StateRing')) found.push(path)
  }
  expect(found).toEqual([])
})

test('rows open with a line and leave the last one open, under a heading or not', async () => {
  const found: string[] = []
  for (const page of ['settings', 'projects', 'shared/settings-ui']) {
    for await (const path of new Glob('**/*.tsx').scan(`${CONSOLE}/${page}`)) {
      const text = await Bun.file(`${CONSOLE}/${page}/${path}`).text()
      if (text.includes('border-y')) found.push(`${page}/${path}`)
    }
  }
  expect(found).toEqual([])
})
