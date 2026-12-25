import { posix } from 'node:path'
import { MAX_NAME_GUESSES } from './constants'
import type { NamedPlace } from './types'

/** Without a longest name, a comment of nothing but brackets is gone through once for each of them. */
const PLACE =
  /(?<![\w./@-])([\w.@()[\]$~+/-]{0,250}[\w)\]]\.[A-Za-z]\w{0,9})(?::(\d{1,6})(?:-(\d{1,6}))?)?/g

/** `src/a.ts`, `src/a.ts:12` or `a.ts:12-15` in a text; `items.length` and such are no files. */
export function namedPlaces(text: string): NamedPlace[] {
  const places = new Map<string, number[]>()
  for (const [, name = '', start, end] of text.matchAll(PLACE)) {
    const path = posix.normalize(name.includes(')') ? name : name.replace(/^\(+/, ''))
    if (!start && !path.includes('/')) continue
    const lines = [start, end].flatMap((line) => (line ? [Number(line)] : []))
    places.set(path, [...(places.get(path) ?? []), ...lines])
  }
  return [...places].map(([path, lines]) => ({ path, lines }))
}

/** Where a name may lead: people write it from the root, cut short, or as seen from the finding. */
export function pathsOf(name: string, findingFile: string, changed: string[]): string[] {
  const guesses = [
    name,
    ...changed.filter((file) => file.endsWith(`/${name}`)),
    posix.join(posix.dirname(findingFile), name),
  ]
  return [...new Set(guesses)]
    .filter((path) => !path.startsWith('..') && !path.startsWith('/'))
    .slice(0, MAX_NAME_GUESSES)
}
