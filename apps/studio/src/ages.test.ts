import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { Glob } from 'bun'

const HERE = import.meta.dir
const DECLARED = /^export (?:async )?(?:function|const) (\w+)/gm
const IMPORTED = /import (?:type )?\{([^}]*)\} from '([^']+)'/g
const PRINTS_AGE = /\bformat(?:Age|Ago)\(/
const KEEPS_TIME = /\buse(?:Minute|ConsoleItems)\(/
/** Around every page or shared by them all: what these print, or know of the time, is no page's. */
const FRAME = /^components\/console\/(?:console-topbar|command-palette|shared\/console-data)\//

const sources = new Map<string, string>()
const declaredIn = new Map<string, string[]>()
for await (const path of new Glob('components/console/**/*.{ts,tsx}').scan(HERE)) {
  if (path.includes('.test.') || FRAME.test(path)) continue
  const source = await Bun.file(`${HERE}/${path}`).text()
  sources.set(path, source)
  for (const [, name = ''] of source.matchAll(DECLARED)) {
    declaredIn.set(name, [...(declaredIn.get(name) ?? []), path])
  }
}

/** A barrel only passes on what its own folder holds: folder and name together find the file. */
function importedBy(source: string, folder: string): string[] {
  return [...source.matchAll(IMPORTED)].flatMap(([, names = '', from = '']) => {
    const place = from.startsWith('@/') ? from.slice(2) : join(folder, from)
    return names
      .split(',')
      .flatMap((name) => declaredIn.get(name.trim()) ?? [])
      .filter((path) => path.startsWith(`${place}/`) || path.startsWith(`${place}.`))
  })
}

/** The files a page is made of, as far as its console components go. */
function partsOf(source: string, folder: string, seen = new Set<string>()): Set<string> {
  for (const path of importedBy(source, folder)) {
    if (seen.has(path)) continue
    seen.add(path)
    partsOf(sources.get(path) ?? '', join(path, '..'), seen)
  }
  return seen
}

test('an age on a page that stays open keeps counting', async () => {
  const [printing, standing]: [string[], string[]] = [[], []]
  for await (const route of new Glob('routes/console/*.tsx').scan(HERE)) {
    const page = partsOf(await Bun.file(`${HERE}/${route}`).text(), 'routes/console')
    const has = (what: RegExp) => [...page].some((path) => what.test(sources.get(path) ?? ''))
    if (!has(PRINTS_AGE)) continue
    printing.push(route)
    if (!has(KEEPS_TIME)) standing.push(route)
  }
  expect(printing.length).toBeGreaterThan(15)
  expect(standing).toEqual([])
})
