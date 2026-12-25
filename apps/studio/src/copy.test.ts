import { expect, test } from 'bun:test'
import { Glob } from 'bun'

/** Biome writes strings in single quotes, so a double-quoted one holds an apostrophe. */
const IN_A_STRING = /"[^"\n]*[A-Za-z]'(t|s|re|ve|ll|d|m)\b[^"\n]*"/
const IN_MARKUP = /^\s*[^\s/*'"`][^'"`{}=;]*[A-Za-z]'(t|s|re|ve|ll|d|m)\b[^'"`]*$/
const COMMENT = /^\s*(\/\/|\/?\*|\{\/\*)/

/** A line of the code to paste, comment and all. */
const PASTED = ['components/console/shared/project-setup/lib/utils/guide-javascript.ts']

/** Words up to an ellipsis; what is cut short (`cw_…`, a sha) has none right before it. */
const WORDS_LEFT_OPEN = /[^'"`<>{}]*\p{L}…/gu
const PENDING = /\p{L}ing\b/u
const PLACEHOLDER = /placeholder/i
const SEARCH_HINT = /^(Search|Find|Filter)\b/

/** The sidebar's switcher shows the name an account chose, and its picture takes the initials of it. */
const NAMES_ACCOUNTS = [
  'components/console/settings/github/installation-row.tsx',
  'components/console/shared/console-data/hooks/use-organizations.ts',
]

async function linesOfCopy(): Promise<{ path: string; line: string }[]> {
  const found: { path: string; line: string }[] = []
  for await (const path of new Glob('**/*.{ts,tsx}').scan(import.meta.dir)) {
    if (path.includes('.test.')) continue
    const lines = (await Bun.file(`${import.meta.dir}/${path}`).text()).split('\n')
    found.push(...lines.filter((line) => !COMMENT.test(line)).map((line) => ({ path, line })))
  }
  return found
}

test('an apostrophe a person reads is a curly one', async () => {
  const straight = (await linesOfCopy()).filter(
    ({ path, line }) => IN_A_STRING.test(line) || (path.endsWith('.tsx') && IN_MARKUP.test(line)),
  )
  expect(straight.map(({ path }) => path)).toEqual(PASTED)
})

test('an ellipsis says something is under way, never that a dialog follows', async () => {
  const open = (await linesOfCopy()).flatMap(({ path, line }) => {
    const phrases = PLACEHOLDER.test(line) ? [] : (line.match(WORDS_LEFT_OPEN) ?? [])
    return phrases
      .filter((phrase) => !PENDING.test(phrase) && !SEARCH_HINT.test(phrase))
      .map((phrase) => `${path}: ${phrase}`)
  })
  expect(open).toEqual([])
})

test('a GitHub account goes by its login, as in front of its repositories', async () => {
  const named = (await linesOfCopy()).filter(({ line }) => /\bname \?\? (\w+\.)?login\b/.test(line))
  expect(named.map(({ path }) => path).sort()).toEqual(NAMES_ACCOUNTS)
})
