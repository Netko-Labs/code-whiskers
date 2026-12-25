import { existsSync, readFileSync } from 'node:fs'
import * as path from 'node:path'
import { Glob } from 'bun'
import { getRootDir } from '../src/utils/shell'

const rootDir = getRootDir()
export const read = (file: string): string => readFileSync(path.join(rootDir, file), 'utf8')

const git = (...args: string[]) => Bun.spawnSync(['git', ...args], { cwd: rootDir })

/** All that git has or would take: nothing installed, nothing built. */
const files = git('ls-files', '--cached', '--others', '--exclude-standard')
  .stdout.toString()
  .split('\n')
  .filter((file) => file && existsSync(path.join(rootDir, file)))

export function matching(pattern: string): string[] {
  const glob = new Glob(pattern)
  return files.filter((file) => glob.match(file))
}

/** Not the conventions, written for any repository, nor `tasks`: what was, or is still to come. */
export const DOCUMENTS = ['README.md', 'CLAUDE.md', ...matching('docs/**/*.md')]
  .filter((file) => file !== 'docs/conventions.md')
  .sort()

/** What a document sets as code in its sentences and tables; its blocks hold examples. */
export function spansOf(file: string) {
  const text = read(file)
    .replace(/^ *```[\s\S]*?^ *```$/gm, (block) => block.replace(/[^\n]/g, ' '))
    .replaceAll('\\|', '|')
  return [...text.matchAll(/(`+)([\s\S]+?)\1/g)].map(({ 2: span = '', index }) => ({
    text: span.trim().replace(/\s+/g, ' '),
    at: `${file}:${text.slice(0, index).split('\n').length}`,
  }))
}

/**
 * Without the migrations, which keep the name of every column that ever was, and without the test
 * itself: its list of exceptions is no proof that a name exists.
 */
const sources = files
  .filter((file) => /\.(?:tsx?|css|json|ya?ml|hbs|env|patch)$/.test(file))
  .filter((file) => !/\/drizzle\/|\/documented-names\.test\.ts$/.test(file))
  .map(read)

/** Where the console sends people to read more: a file of this repository on GitHub. */
export const linksFromCode = (): string[] =>
  sources.flatMap(
    (text) => text.match(/(?<=code-whiskers\/blob\/main\/)[\w\-./]+\.md[\w#-]*/g) ?? [],
  )

const words = new Set(
  [
    ...sources.flatMap((text) => text.match(/[\w$]+/g) ?? []),
    ...sources.flatMap((text) => text.match(/[\w$]+(?:-[\w$]+)+/g) ?? []),
    // `--color-ink-card` is what a class calls `ink-card`.
    ...sources.flatMap((text) => text.match(/(?<=--[a-z]+-)[\w-]+(?=:)/g) ?? []),
    ...files.flatMap((file) => file.split(/[/.]/)),
  ].map((word) => word.toLowerCase()),
)

/** The words of a span that nothing in the code is called. */
export const unknownIn = (span: string): string[] =>
  span.split(/[^\w$-]+/).filter((word) => {
    const name = word.replace(/^-+/, '').toLowerCase()
    return /^\w[\w$-]*\w$/.test(name) && /[a-z]/.test(name) && !words.has(name)
  })

/** `:id`, `$id`, `${id}` and `<id>` all stand for something the caller fills in. */
const withoutNames = (route: string) =>
  route.replace(/\$\{[^}]*\}|[:$]\w+|<\w+>/g, ':name').replace(/\/[$*]?$/, '')

const pieces = new Set(
  sources
    .flatMap((text) => [...text.matchAll(/['"`](\/[a-z:$][\w\-/.:$*{}]*)['"`?]/g)])
    .map(([, route = '']) => withoutNames(route)),
)

/** A route is written in parts: a prefix where routes are gathered, the rest where it answers. */
function isMadeOfPieces(route: string): boolean {
  if (route === '') return true
  const ends = [...route.matchAll(/\/|$/g)].map(({ index }) => index).filter((end) => end > 0)
  return ends.some((end) => pieces.has(route.slice(0, end)) && isMadeOfPieces(route.slice(end)))
}

/** Also true of an end by itself, for a table that names what several routes begin with once. */
export function isAnswered(route: string): boolean {
  const asked = withoutNames(route)
  return isMadeOfPieces(asked) || [...pieces].some((piece) => piece.endsWith(asked))
}

/** Not there to look at, so all its words must be in the code. */
const isBuilt = (pattern: string): boolean =>
  git('check-ignore', '--quiet', `${pattern}/built`).exitCode === 0 &&
  unknownIn(pattern).length === 0

/** A file, a folder or what a build writes; `{app}`, `<name>` and `…` stand for anything. */
export function isInTree(name: string): boolean {
  const pattern = name.replace(/\{[\w-]+\}|<[\w-]+>|…/g, '*').replace(/\/$/, '')
  return matching(pattern).length > 0 || matching(`${pattern}/**`).length > 0 || isBuilt(pattern)
}

/** The anchors GitHub gives the headings of a document. */
const anchorsOf = (file: string): string[] =>
  [...read(file).matchAll(/^#+ (.+)$/gm)].map(([, heading = '']) =>
    heading
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .replace(/\s/g, '-'),
  )

/** `docs/reviews.md#settings`: the file is there, and so is the heading. */
export function isReadable(target: string): boolean {
  const [file = '', anchor] = target.split('#')
  return isInTree(file) && (!anchor || anchorsOf(file).includes(anchor))
}
