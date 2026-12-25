import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const PLUGIN = /'\.\/src\/server\/plugins\/(.+)'/g

test('no plugin is left out without a word, and the pool closes after all of them', () => {
  const config = readFileSync(join(import.meta.dir, '../../vite.config.ts'), 'utf8')
  const registered = Array.from(config.matchAll(PLUGIN), ([, file]) => file)
  expect(new Set(registered)).toEqual(new Set(readdirSync(join(import.meta.dir, 'plugins'))))
  expect(registered.at(-1)).toBe('shutdown.ts')
})
