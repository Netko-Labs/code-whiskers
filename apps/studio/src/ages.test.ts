import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { readSources } from '@/shared/read-sources'

const DECLARED = /^export (?:async )?(?:function|const) (\w+)/gm
const IMPORTED = /import (?:type )?\{([^}]*)\} from '([^']+)'/g
const PRINTS_AGE = /\bformat(?:Age|Ago)\(/
const KEEPS_TIME = /\buse(?:Minute|ConsoleItems)\(/
/** Around every page or shared by them all: what these print, or know of the time, is no page's. */
const FRAME =
  /^components\/console\/(?:console-(?:nav|topbar)|command-palette|scope-picker|shared\/console-data)\//

const sources = new Map<string, string>()
const declaredIn = new Map<string, string[]>()
for (const { path, text } of await readSources('', { files: 'components/console/**/*.{ts,tsx}' })) {
  if (FRAME.test(path)) continue
  sources.set(path, text)
  for (const [, name = ''] of text.matchAll(DECLARED)) {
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
  for (const { path: route, text } of await readSources('', { files: 'routes/console/*.tsx' })) {
    const page = partsOf(text, 'routes/console')
    const has = (what: RegExp) => [...page].some((path) => what.test(sources.get(path) ?? ''))
    if (!has(PRINTS_AGE)) continue
    printing.push(route)
    if (!has(KEEPS_TIME)) standing.push(route)
  }
  expect(printing.length).toBeGreaterThan(15)
  expect(standing).toEqual([])
})
