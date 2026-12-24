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
